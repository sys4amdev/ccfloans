import { describe, expect, it } from "vitest";
import { hitRateLimit } from "../lib/limiter";

describe("hitRateLimit", () => {
  const T = 1_000_000;

  it("allows up to the maximum, then blocks", () => {
    for (let i = 0; i < 3; i++) {
      expect(hitRateLimit("t-max", "ip1", 3, 60_000, T + i).limited).toBe(
        false,
      );
    }
    const blocked = hitRateLimit("t-max", "ip1", 3, 60_000, T + 10);
    expect(blocked.limited).toBe(true);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("allows again once the window has passed", () => {
    for (let i = 0; i < 3; i++)
      hitRateLimit("t-window", "ip1", 3, 60_000, T + i);
    expect(hitRateLimit("t-window", "ip1", 3, 60_000, T + 30_000).limited).toBe(
      true,
    );
    expect(hitRateLimit("t-window", "ip1", 3, 60_000, T + 60_002).limited).toBe(
      false,
    );
  });

  it("does not extend the block when attempts are refused", () => {
    for (let i = 0; i < 2; i++) hitRateLimit("t-extend", "ip1", 2, 60_000, T);
    for (let i = 1; i <= 20; i++)
      hitRateLimit("t-extend", "ip1", 2, 60_000, T + i * 1000);
    expect(hitRateLimit("t-extend", "ip1", 2, 60_000, T + 60_001).limited).toBe(
      false,
    );
  });

  it("keeps different visitors and different buckets separate", () => {
    for (let i = 0; i < 2; i++) hitRateLimit("t-sep", "ip1", 2, 60_000, T);
    expect(hitRateLimit("t-sep", "ip1", 2, 60_000, T + 1).limited).toBe(true);
    expect(hitRateLimit("t-sep", "ip2", 2, 60_000, T + 1).limited).toBe(false);
    expect(hitRateLimit("t-other", "ip1", 2, 60_000, T + 1).limited).toBe(
      false,
    );
  });
});
