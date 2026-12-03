// src/app/actions/apply.ts

"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import {
  applicationServerSchema,
  existingApplicationServerSchema,
} from "@/lib/validations";
import { sendApplicationEmail, sendExistingClientEmail } from "@/lib/email";
import { buildFileName, detectFileType, MAX_FILE_BYTES } from "@/lib/files";
import {
  fingerprint,
  isRateLimited,
  markSubmitted,
  wasRecentlySubmitted,
} from "@/lib/rate-limit";

export type ApplyResult = { ok: true } | { ok: false; error: string };

const BAD: ApplyResult = {
  ok: false,
  error: "Please check the form and try again.",
};
const TOO_MANY: ApplyResult = {
  ok: false,
  error: "Too many applications from this connection. Please try again later.",
};
const NOT_SENT: ApplyResult = {
  ok: false,
  error:
    "We couldn't send your application. Please try again in a few minutes.",
};

const digits = (s: string) => s.replace(/\D/g, "");

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

function formToObject(fd: FormData): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
  o.consent = o.consent === "true";
  return o;
}

// ---------------------------------------------------------------
// New client: the form fields plus an ID card file, sent as an email attachment
// ---------------------------------------------------------------
export async function submitApplication(input: unknown): Promise<ApplyResult> {
  if (!(input instanceof FormData)) return BAD;

  // 1. Server-side validation
  const parsed = applicationServerSchema.safeParse(formToObject(input));
  if (!parsed.success) return BAD;
  const { hp, submissionId, ...data } = parsed.data;

  // 2. Honeypot: people never see this field. Pretend success, send nothing.
  if (hp) return { ok: true };

  // 3. Rate limit by IP
  if (isRateLimited(await clientIp())) return TOO_MANY;

  // 4. Duplicate: same details already sent in the last 10 minutes
  const fp = fingerprint([
    "new",
    digits(data.phone),
    digits(data.accountNumber),
    data.amountRequested,
  ]);
  if (wasRecentlySubmitted(fp)) return { ok: true };

  // 5. The ID card: checked by its real contents, not its name or reported type
  const file = input.get("idCard");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Please upload your ID card." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: "Your ID card must be smaller than 4 MB." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectFileType(bytes);
  if (!detected) {
    return { ok: false, error: "Your ID card must be a JPG, PNG or PDF file." };
  }

  // 6. Send. The idempotency key stops Resend sending the same request twice.
  const payloadHash = createHash("sha256")
    .update(JSON.stringify(data))
    .update(bytes)
    .digest("hex")
    .slice(0, 16);
  const result = await sendApplicationEmail(
    data,
    new Date(),
    `loan-application/${submissionId}-${payloadHash}`,
    {
      filename: `ID card - ${buildFileName(file.name, detected.ext)}`,
      content: Buffer.from(bytes),
    },
  );

  // 7. Success only if Resend accepted the email
  if (!result.ok) return NOT_SENT;
  markSubmitted(fp);
  return { ok: true };
}

// ---------------------------------------------------------------
// Existing client: no file, just enough details to find them
// ---------------------------------------------------------------
export async function submitExistingApplication(
  input: unknown,
): Promise<ApplyResult> {
  const parsed = existingApplicationServerSchema.safeParse(input);
  if (!parsed.success) return BAD;
  const { hp, submissionId, ...data } = parsed.data;

  if (hp) return { ok: true };
  if (isRateLimited(await clientIp())) return TOO_MANY;

  const fp = fingerprint([
    "existing",
    data.fullName.toLowerCase().replace(/\s+/g, " "),
    digits(data.accountNumber),
    data.amountRequested,
  ]);
  if (wasRecentlySubmitted(fp)) return { ok: true };

  const payloadHash = createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 16);
  const result = await sendExistingClientEmail(
    data,
    new Date(),
    `existing-client/${submissionId}-${payloadHash}`,
  );

  if (!result.ok) return NOT_SENT;
  markSubmitted(fp);
  return { ok: true };
}
