// src/lib/email.ts

import "server-only";
import { Resend } from "resend";
import type { ApplicationData } from "@/lib/validations";
import { formatKina } from "@/lib/utils";

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function sendApplicationEmail(
  app: ApplicationData,
  submittedAt: Date,
  idempotencyKey: string,
): Promise<{ ok: true; id: string } | { ok: false }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = process.env.ADMIN_EMAIL;
  if (!apiKey || !from || !to) {
    console.error("Application email is not configured");
    return { ok: false };
  }

  const when = `${submittedAt.toLocaleString("en-GB", {
    timeZone: "Pacific/Port_Moresby",
    dateStyle: "medium",
    timeStyle: "short",
  })} (PNG time)`;

  const dash = (v: string) => v || "—";
  const rows: [string, string][] = [
    ["Full Name", app.fullName],
    ["Phone Number", app.phone],
    ["Email", dash(app.email)],
    ["Address or Location", dash(app.address)],
    ["Bank Name", app.bankName],
    ["Account Name", app.accountName],
    ["Account Number", app.accountNumber],
    ["Branch", dash(app.branch)],
    ["Amount Requested", formatKina(app.amountRequested)],
    ["Preferred Duration", dash(app.preferredDuration)],
    ["Loan Purpose", dash(app.loanPurpose)],
    ["Additional Notes", dash(app.notes)],
    ["Submitted", when],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px 8px 0;width:40%;vertical-align:top;color:#52525b;font-size:14px;">${esc(label)}</td><td style="padding:8px 0;font-size:14px;white-space:pre-wrap;">${esc(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html><html><body style="margin:0;padding:16px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:8px;">
<tr><td style="padding:20px 24px;border-bottom:1px solid #e4e4e7;">
<h1 style="margin:0;font-size:20px;">New Loan Application</h1>
<p style="margin:4px 0 0;color:#52525b;font-size:14px;">Received through the CCFLoans website. Review it manually. Nothing has been recorded in the system.</p>
</td></tr>
<tr><td style="padding:8px 24px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowsHtml}</table></td></tr>
</table></body></html>`;

  const text = `New Loan Application\n\n${rows.map(([l, v]) => `${l}: ${v}`).join("\n")}`;

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from,
        to,
        replyTo: app.email || undefined,
        subject: `New Loan Application — ${app.fullName.replace(/[\r\n]+/g, " ")}`,
        html,
        text,
      },
      { idempotencyKey },
    );
    if (error || !data?.id) {
      console.error("Application email rejected:", {
        name: error?.name,
        message: error?.message,
        statusCode: error?.statusCode,
        response: error,
      });

      return { ok: false };
    }
    return { ok: true, id: data.id };
  } catch (error) {
    console.error("Application email request failed:", error);
    return { ok: false };
  }
}

// phase 8
export type ProviderResult =
  | { ok: true; id: string }
  | { ok: false; uncertain: boolean; errorName: string };

/** Sends one email from the admin system. `uncertain` means we could not tell whether it left. */
export async function sendAdminEmail(m: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  idempotencyKey: string;
}): Promise<ProviderResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error("Email is not configured");
    return { ok: false, uncertain: false, errorName: "not_configured" };
  }
  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from,
        to: m.to,
        replyTo: m.replyTo || undefined,
        subject: m.subject,
        html: m.html,
        text: m.text,
      },
      { idempotencyKey: m.idempotencyKey },
    );
    if (error || !data?.id) {
      console.error("Email rejected:", error?.name ?? "no id returned");
      return {
        ok: false,
        uncertain: false,
        errorName: error?.name ?? "no_id_returned",
      };
    }
    return { ok: true, id: data.id };
  } catch {
    console.error("Email request failed");
    return { ok: false, uncertain: true, errorName: "request_failed" };
  }
}
