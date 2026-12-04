// src/lib/rate-limits.ts

import "server-only";
import { createHash } from "node:crypto";

// Best-effort, in-memory. Each serverless instance keeps its own counts.
const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, number[]>();

export function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    attempts.set(key, recent);
    return true;
  }
  recent.push(now);
  attempts.set(key, recent);
  if (attempts.size > 1000) {
    for (const [k, v] of attempts) {
      if (v.every((t) => now - t >= WINDOW_MS)) attempts.delete(k);
    }
  }
  return false;
}

// Same applicant details submitted again within 10 minutes = duplicate.
// Only a hash is kept in memory, never the details themselves.
const DEDUPE_MS = 10 * 60 * 1000;
const submitted = new Map<string, number>();

export function fingerprint(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function wasRecentlySubmitted(fp: string): boolean {
  const at = submitted.get(fp);
  return at !== undefined && Date.now() - at < DEDUPE_MS;
}

export function markSubmitted(fp: string): void {
  const now = Date.now();
  submitted.set(fp, now);
  if (submitted.size > 1000) {
    for (const [k, t] of submitted)
      if (now - t >= DEDUPE_MS) submitted.delete(k);
  }
}
