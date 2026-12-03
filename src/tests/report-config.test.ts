// src/tests/report-config.test.ts

import { describe, expect, it } from "vitest";
import {
  activityLabels,
  defaultRange,
  isReportKey,
  parseRange,
  pngDayStart,
  pngRangeBounds,
  presetRanges,
  reportGroups,
  reportInfo,
  reportKeys,
} from "../lib/report-config";

describe("report registry", () => {
  it("every report has info and appears in exactly one group", () => {
    const grouped = reportGroups.flatMap((g) => g.keys);
    for (const k of reportKeys) {
      expect(reportInfo[k], k).toBeDefined();
      expect(
        grouped.filter((x) => x === k),
        k,
      ).toHaveLength(1);
    }
    expect(grouped).toHaveLength(reportKeys.length);
  });
  it("recognises valid keys only", () => {
    expect(isReportKey("money-lent")).toBe(true);
    expect(isReportKey("clients; drop table")).toBe(false);
    expect(isReportKey("")).toBe(false);
  });
  it("labels the lending events", () => {
    expect(activityLabels["loan.repayment_recorded"]).toBe("Payment received");
    expect(activityLabels["carryforward.confirmed"]).toBe(
      "Loan carried forward",
    );
    expect(activityLabels["email.sent"]).toBeUndefined();
    expect(activityLabels["document.viewed"]).toBeUndefined();
  });
});

describe("parseRange", () => {
  const today = "2026-12-03";
  it("defaults to this month so far", () => {
    expect(defaultRange(today)).toEqual({
      from: "2026-12-01",
      to: "2026-12-03",
    });
    expect(parseRange(undefined, undefined, today)).toEqual({
      range: { from: "2026-12-01", to: "2026-12-03" },
      error: null,
    });
  });
  it("accepts a valid range, including a single day", () => {
    expect(parseRange("2026-11-01", "2026-11-30", today).error).toBeNull();
    expect(parseRange("2026-11-15", "2026-11-15", today).range).toEqual({
      from: "2026-11-15",
      to: "2026-11-15",
    });
  });
  it("rejects bad or reversed dates and falls back", () => {
    for (const [f, t] of [
      ["2026-02-30", "2026-03-01"],
      ["abc", "2026-03-01"],
      ["2026-03-01", "2026/03/05"],
    ]) {
      const r = parseRange(f, t, today);
      expect(r.error, `${f} ${t}`).not.toBeNull();
      expect(r.range).toEqual(defaultRange(today));
    }
    expect(parseRange("2026-12-05", "2026-12-01", today).error).toMatch(
      /on or before/,
    );
  });
});

describe("presetRanges", () => {
  it("builds the standard ranges", () => {
    const p = Object.fromEntries(
      presetRanges("2026-12-03").map((x) => [x.label, x.range]),
    );
    expect(p["This month"]).toEqual({ from: "2026-12-01", to: "2026-12-03" });
    expect(p["Last month"]).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(p["Last 30 days"]).toEqual({ from: "2026-11-04", to: "2026-12-03" });
    expect(p["This year"]).toEqual({ from: "2026-01-01", to: "2026-12-03" });
  });
  it("handles January and leap-year February", () => {
    const jan = presetRanges("2027-01-10").find(
      (x) => x.label === "Last month",
    )!;
    expect(jan.range).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    const mar = presetRanges("2028-03-05").find(
      (x) => x.label === "Last month",
    )!;
    expect(mar.range).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});

describe("PNG day boundaries", () => {
  it("a PNG day starts at 14:00 UTC the day before", () => {
    expect(pngDayStart("2026-12-03").toISOString()).toBe(
      "2026-12-02T14:00:00.000Z",
    );
  });
  it("a range includes its last day and excludes the next", () => {
    const { start, endExclusive } = pngRangeBounds({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(start.toISOString()).toBe("2026-11-30T14:00:00.000Z");
    expect(endExclusive.toISOString()).toBe("2026-12-31T14:00:00.000Z");
  });
});
