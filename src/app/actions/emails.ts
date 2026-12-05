// src/app/actions/emails.ts

"use server";

import { createHash } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { sendAdminEmail } from "@/lib/email";
import { prepareEmail } from "@/lib/email-builder";
import { emailPreviewSchema, sendEmailSchema } from "@/lib/validations";
import { formatDateTime } from "@/lib/utils";

export type PreviewResult =
  | {
      ok: true;
      subject: string;
      html: string;
      recipient: string;
      clientName: string;
      lastSent: string | null;
    }
  | { ok: false; error: string };

export type SendResult =
  | { ok: true; recipient: string; warning?: string }
  | { ok: false; error: string; duplicate?: boolean };

const fail = (error: string) => ({ ok: false, error }) as const;
const BAD_FORM = fail("Please check the form and try again.");

// Identifies "the same email": same type, loan, payment, recipient and wording.
function contentHash(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

async function findPriorSend(loanId: string, hash: string) {
  const [row] = await db
    .select({ createdAt: auditLogs.createdAt })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "loan"),
        eq(auditLogs.entityId, loanId),
        eq(auditLogs.action, "email.sent"),
        sql`${auditLogs.newValues}->>'contentHash' = ${hash}`,
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(1);
  return row ?? null;
}

export async function previewEmail(
  loanId: unknown,
  input: unknown,
): Promise<PreviewResult> {
  await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = emailPreviewSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;

  try {
    const prepared = await prepareEmail(
      id.data,
      parsed.data.type,
      parsed.data.transactionId,
    );
    if (!prepared.ok) return prepared;

    const hash = contentHash([
      parsed.data.type,
      id.data,
      prepared.transactionId ?? "",
      prepared.recipient,
      prepared.email.subject,
      prepared.email.text,
    ]);
    const prior = await findPriorSend(id.data, hash);

    return {
      ok: true,
      subject: prepared.email.subject,
      html: prepared.email.html,
      recipient: prepared.recipient,
      clientName: prepared.clientName,
      lastSent: prior ? formatDateTime(prior.createdAt) : null,
    };
  } catch {
    console.error("previewEmail failed");
    return fail("Could not prepare the preview. Please try again.");
  }
}

export async function sendLoanEmail(
  loanId: unknown,
  input: unknown,
): Promise<SendResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = sendEmailSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;
  const v = parsed.data;

  try {
    // Always rebuilt on the server from current data. The browser never supplies the content.
    const prepared = await prepareEmail(id.data, v.type, v.transactionId);
    if (!prepared.ok) return prepared;

    const hash = contentHash([
      v.type,
      id.data,
      prepared.transactionId ?? "",
      prepared.recipient,
      prepared.email.subject,
      prepared.email.text,
    ]);

    if (!v.allowResend) {
      const prior = await findPriorSend(id.data, hash);
      if (prior) {
        return {
          ok: false,
          duplicate: true,
          error: `This exact email was already sent on ${formatDateTime(prior.createdAt)}.`,
        };
      }
    }

    const result = await sendAdminEmail({
      to: prepared.recipient,
      subject: prepared.email.subject,
      html: prepared.email.html,
      text: prepared.email.text,
      replyTo: process.env.ADMIN_EMAIL,
      idempotencyKey: `admin-email/${v.attemptId}/${hash.slice(0, 32)}`,
    });

    // Record what happened. The email body is never stored.
    const base = {
      clientId: prepared.clientId,
      loanId: id.data,
      emailType: v.type,
      recipient: prepared.recipient,
      subject: prepared.email.subject,
      contentHash: hash,
      transactionId: prepared.transactionId,
    };
    let historySaved = true;
    try {
      await db.insert(auditLogs).values({
        entityType: "loan",
        entityId: id.data,
        action: result.ok ? "email.sent" : "email.failed",
        newValues: result.ok
          ? { ...base, status: "sent", resendMessageId: result.id }
          : {
              ...base,
              status: result.uncertain ? "unconfirmed" : "failed",
              errorName: result.errorName,
            },
        performedBy: adminId,
      });
    } catch {
      historySaved = false;
      console.error("Email history could not be saved");
    }

    revalidatePath(`/en/loans/${id.data}`);
    revalidatePath("/en/clients/[id]", "page");

    if (!result.ok) {
      return fail(
        result.uncertain
          ? "We could not confirm whether the email was sent. Check the Resend dashboard before trying again. If you try again here it will not send twice."
          : "The email was not sent. Check the details and try again.",
      );
    }
    return {
      ok: true,
      recipient: prepared.recipient,
      warning: historySaved
        ? undefined
        : "The email was sent, but the history entry could not be saved.",
    };
  } catch {
    console.error("sendLoanEmail failed");
    return fail(
      "Could not send the email. Check the email history before trying again.",
    );
  }
}
