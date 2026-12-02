// src/app/actions/apply.ts

"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { applicationServerSchema } from "@/lib/validations";
import { sendApplicationEmail } from "@/lib/email";
import {
  fingerprint,
  isRateLimited,
  markSubmitted,
  wasRecentlySubmitted,
} from "@/lib/rate-limit";

export type ApplyResult = { ok: true } | { ok: false; error: string };

export async function submitApplication(input: unknown): Promise<ApplyResult> {
  // 1. Server-side validation
  const parsed = applicationServerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please check the form and try again." };
  }
  const { hp, submissionId, ...data } = parsed.data;

  // 2. Honeypot: people never see this field. Pretend success, send nothing.
  if (hp) return { ok: true };

  // 3. Rate limit by IP
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  if (isRateLimited(ip)) {
    return {
      ok: false,
      error:
        "Too many applications from this connection. Please try again later.",
    };
  }

  // 4. Duplicate: same details already sent in the last 10 minutes
  const digits = (s: string) => s.replace(/\D/g, "");
  const fp = fingerprint([
    digits(data.phone),
    digits(data.accountNumber),
    data.amountRequested,
  ]);
  if (wasRecentlySubmitted(fp)) return { ok: true };

  // 5. Send. The idempotency key stops Resend sending the same request twice.
  const payloadHash = createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 16);
  const result = await sendApplicationEmail(
    data,
    new Date(),
    `loan-application/${submissionId}-${payloadHash}`,
  );

  // 6. Success only if Resend accepted the email
  if (!result.ok) {
    return {
      ok: false,
      error:
        "We couldn't send your application. Please try again in a few minutes.",
    };
  }
  markSubmitted(fp);
  return { ok: true };
}
