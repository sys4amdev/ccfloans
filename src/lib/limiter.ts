// Simple in-memory limiter. Each serverless instance keeps its own counts,
// so treat it as a first layer and also add a Vercel Firewall rule.
type Entry = { hits: number[]; windowMs: number };
const entries = new Map<string, Entry>();

export function hitRateLimit(
  bucket: string,
  key: string,
  max: number,
  windowMs: number,
  now: number = Date.now(),
): { limited: boolean; retryAfterSeconds: number } {
  const id = `${bucket}:${key}`;
  const hits = (entries.get(id)?.hits ?? []).filter((t) => now - t < windowMs);

  if (hits.length >= max) {
    // Blocked attempts are not recorded, so the lock cannot be extended
    entries.set(id, { hits, windowMs });
    return {
      limited: true,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((windowMs - (now - hits[0])) / 1000),
      ),
    };
  }

  hits.push(now);
  entries.set(id, { hits, windowMs });

  if (entries.size > 2000) {
    for (const [k, e] of entries) {
      if (e.hits.every((t) => now - t >= e.windowMs)) entries.delete(k);
    }
  }
  return { limited: false, retryAfterSeconds: 0 };
}

// Shared by /api/verify-client and the existing-client submit action,
// so both count toward the same allowance (within one server instance).
export const hitVerifyIpLimit = (ip: string) =>
  hitRateLimit("verify-client-ip", ip, 8, 15 * 60 * 1000);

export const hitVerifyAccountLimit = (account: string) =>
  hitRateLimit("verify-client-acct", account, 6, 60 * 60 * 1000);
