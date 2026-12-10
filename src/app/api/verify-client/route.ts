import { NextResponse } from "next/server";
import { normalizeAccountNumber } from "@/lib/account-number";
import { hitVerifyAccountLimit, hitVerifyIpLimit } from "@/lib/limiter";
import { phoneKey } from "@/lib/phone";
import { isRegisteredClient } from "@/lib/verify-client";

// Every answer takes about the same time, whatever the outcome
const MIN_RESPONSE_MS = 450;
const JITTER_MS = 150;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const json = (
  body: Record<string, unknown>,
  status = 200,
  extra: Record<string, string> = {},
) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });

export async function POST(request: Request) {
  const started = Date.now();

  // 1. A browser on another website may not call this
  const origin = request.headers.get("origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      // leave empty, which fails the check below
    }
    if (originHost !== request.headers.get("host")) {
      return json({ status: "forbidden" }, 403);
    }
  }

  // 2. Small JSON requests only
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  ) {
    return json({ status: "invalid", error: "Unsupported request." }, 415);
  }
  if (Number(request.headers.get("content-length") ?? 0) > 1024) {
    return json({ status: "invalid", error: "Request too large." }, 413);
  }

  // 3. Rate limit by IP. Every attempt counts, including bad ones.
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const ipLimit = hitVerifyIpLimit(ip);

  if (ipLimit.limited) {
    return json(
      { status: "rate_limited", retryAfterSeconds: ipLimit.retryAfterSeconds },
      429,
      { "Retry-After": String(ipLimit.retryAfterSeconds) },
    );
  }

  // 4. Validate both details
  let account: string | null = null;
  let phone: string | null = null;
  try {
    const body = (await request.json()) as {
      accountNumber?: unknown;
      phone?: unknown;
    } | null;
    account = normalizeAccountNumber(body?.accountNumber);
    phone = phoneKey(body?.phone);
  } catch {
    // both stay null
  }
  if (!account) {
    return json(
      {
        status: "invalid",
        field: "accountNumber",
        error: "Enter your account number using digits only.",
      },
      400,
    );
  }
  if (!phone) {
    return json(
      {
        status: "invalid",
        field: "phone",
        error: "Enter your phone number, for example 7123 4567.",
      },
      400,
    );
  }

  // 5. Limit guessing for one account, from any number of connections
  const acctLimit = hitVerifyAccountLimit(account);

  if (acctLimit.limited) {
    return json(
      {
        status: "rate_limited",
        retryAfterSeconds: acctLimit.retryAfterSeconds,
      },
      429,
      { "Retry-After": String(acctLimit.retryAfterSeconds) },
    );
  }

  // 6. Look it up. Only a yes or no goes back, never any client details.
  let result: Record<string, unknown>;
  let status = 200;
  try {
    const found = await isRegisteredClient(account, phone);
    result = { status: found ? "verified" : "not_found" };
  } catch {
    console.error("Client check failed"); // never log the account or phone number
    result = { status: "unavailable" };
    status = 503;
  }

  // 7. Same response time for every outcome
  const wait =
    MIN_RESPONSE_MS + Math.random() * JITTER_MS - (Date.now() - started);
  if (wait > 0) await sleep(wait);

  return json(result, status);
}
