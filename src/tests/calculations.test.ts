// src/tests/calculations.test.ts

import { describe, expect, it } from "vitest";
import {
  addDays,
  calculateLoan,
  canTransition,
  daysBetween,
  displayStatus,
  isValidDate,
  outstandingBalance,
  sumAmounts,
  allocateRepayment,
  toMoney,
  carryForwardEligibility,
  compareMoney,
  pngDateOf,
  approvalTimestamp,
} from "@/lib/calculations";

describe("calculateLoan", () => {
  it.each([
    ["100", "35", "35.00", "135.00"],
    ["500", "35", "175.00", "675.00"],
    ["1000", "35", "350.00", "1350.00"],
    ["2000", "35", "700.00", "2700.00"],
    ["1000", "12.5", "125.00", "1125.00"],
    ["1000", "0", "0.00", "1000.00"],
  ])("K%s at %s%%", (p, r, interest, total) => {
    const c = calculateLoan(p, r);
    expect(c.interestAmount).toBe(interest);
    expect(c.totalDue).toBe(total);
  });

  it("rounds half-up to 2 decimal places", () => {
    expect(calculateLoan("100.10", "35")).toMatchObject({
      interestAmount: "35.04", // 35.035
      totalDue: "135.14",
    });
    expect(calculateLoan("333.33", "35")).toMatchObject({
      interestAmount: "116.67", // 116.6655
      totalDue: "450.00",
    });
    expect(calculateLoan("0.01", "35")).toMatchObject({
      interestAmount: "0.00",
      totalDue: "0.01",
    });
  });

  it("formats principal and rate to 2 decimals", () => {
    expect(calculateLoan("1000", "35")).toMatchObject({
      principal: "1000.00",
      interestRate: "35.00",
    });
  });

  it("handles the largest allowed amount", () => {
    expect(calculateLoan("999999.99", "100").totalDue).toBe("1999999.98");
  });
});

describe("balances", () => {
  it("adds without floating point errors", () => {
    expect(sumAmounts(["0.10", "0.20"])).toBe("0.30");
    expect(sumAmounts([])).toBe("0.00");
  });
  it("calculates the outstanding balance", () => {
    expect(outstandingBalance("1350.00", "450.50")).toBe("899.50");
    expect(outstandingBalance("1350.00", "1350.00")).toBe("0.00");
  });
});

describe("dates", () => {
  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-01", 14)).toBe("2026-12-15");
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("counts days between dates", () => {
    expect(daysBetween("2026-12-01", "2026-12-15")).toBe(14);
    expect(daysBetween("2026-12-15", "2026-12-01")).toBe(-14);
  });
  it("validates dates", () => {
    expect(isValidDate("2026-12-01")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("12/01/2026")).toBe(false);
    expect(isValidDate("1999-01-01")).toBe(false);
    expect(isValidDate("")).toBe(false);
  });
});

describe("status transitions", () => {
  it("allows the normal path", () => {
    expect(canTransition("Draft", "Approved")).toBe(true);
    expect(canTransition("Approved", "Active")).toBe(true);
    expect(canTransition("Active", "Paid")).toBe(true);
    expect(canTransition("Overdue", "RolledOver")).toBe(true);
  });
  it("blocks shortcuts and reversals", () => {
    expect(canTransition("Draft", "Active")).toBe(false);
    expect(canTransition("Draft", "Paid")).toBe(false);
    expect(canTransition("Active", "Cancelled")).toBe(false);
    expect(canTransition("Paid", "Active")).toBe(false);
    expect(canTransition("Cancelled", "Draft")).toBe(false);
  });
});

describe("displayStatus", () => {
  const today = "2026-12-01";
  it("shows Active when the due date is far away", () => {
    expect(displayStatus("Active", "2026-12-15", today)).toBe("Active");
  });
  it("shows Due Soon within 3 days, including today", () => {
    expect(displayStatus("Active", "2026-12-04", today)).toBe("Due Soon");
    expect(displayStatus("Active", "2026-12-01", today)).toBe("Due Soon");
  });
  it("shows Overdue after the due date", () => {
    expect(displayStatus("Active", "2026-11-30", today)).toBe("Overdue");
  });
  it("leaves other statuses alone", () => {
    expect(displayStatus("Draft", "2026-11-01", today)).toBe("Draft");
    expect(displayStatus("Paid", "2026-11-01", today)).toBe("Paid");
    expect(displayStatus("Approved", "2026-11-01", today)).toBe("Approved");
  });
});

// phase 6
describe("toMoney", () => {
  it("normalises to 2 decimal places", () => {
    expect(toMoney("500")).toBe("500.00");
    expect(toMoney("500.5")).toBe("500.50");
  });
});

describe("allocateRepayment", () => {
  it("accepts a partial payment", () => {
    expect(allocateRepayment("1350.00", "0.00", "500")).toEqual({
      ok: true,
      balanceBefore: "1350.00",
      balanceAfter: "850.00",
      fullyPaid: false,
    });
  });
  it("accounts for earlier payments", () => {
    expect(allocateRepayment("1350.00", "850.00", "300.50")).toMatchObject({
      ok: true,
      balanceBefore: "500.00",
      balanceAfter: "199.50",
      fullyPaid: false,
    });
  });
  it("marks the loan fully paid only at exactly zero", () => {
    expect(allocateRepayment("1350.00", "850.00", "500")).toMatchObject({
      ok: true,
      balanceAfter: "0.00",
      fullyPaid: true,
    });
    expect(allocateRepayment("1350.00", "850.00", "499.99")).toMatchObject({
      ok: true,
      balanceAfter: "0.01",
      fullyPaid: false,
    });
  });
  it("rejects overpayment, even by one toea", () => {
    expect(allocateRepayment("1350.00", "850.00", "500.01")).toEqual({
      ok: false,
      reason: "overpayment",
      balanceBefore: "500.00",
    });
    expect(allocateRepayment("1350.00", "1350.00", "0.01")).toMatchObject({
      ok: false,
      reason: "overpayment",
    });
  });
  it("rejects invalid amounts", () => {
    for (const a of ["0", "-5", "abc", "", "10.555"]) {
      expect(allocateRepayment("1350.00", "0.00", a), a).toMatchObject({
        ok: false,
        reason: "invalid",
      });
    }
  });
  it("has no floating point errors", () => {
    expect(allocateRepayment("0.30", "0.10", "0.20")).toMatchObject({
      ok: true,
      balanceAfter: "0.00",
      fullyPaid: true,
    });
  });
});

// phase 7
describe("carry-forward calculation", () => {
  it("matches the example in the specification", () => {
    expect(calculateLoan("1350.00", "35")).toMatchObject({
      principal: "1350.00",
      interestAmount: "472.50",
      totalDue: "1822.50",
    });
  });
  it("supports a zero-interest extension", () => {
    expect(calculateLoan("1000.00", "0")).toMatchObject({
      interestAmount: "0.00",
      totalDue: "1000.00",
    });
  });
  it("rounds half-up on odd balances", () => {
    expect(calculateLoan("899.99", "35")).toMatchObject({
      interestAmount: "315.00", // 314.9965
      totalDue: "1214.99",
    });
  });
});

describe("carryForwardEligibility", () => {
  const today = "2026-12-10";
  it("allows an active loan that is due or overdue with a balance", () => {
    expect(
      carryForwardEligibility("Active", "2026-12-04", "1000.00", today),
    ).toEqual({ ok: true });
    expect(
      carryForwardEligibility("Active", "2026-12-10", "0.01", today),
    ).toEqual({ ok: true });
    expect(
      carryForwardEligibility("Overdue", "2026-12-01", "500.00", today),
    ).toEqual({ ok: true });
  });
  it("refuses a loan that is not due yet", () => {
    expect(
      carryForwardEligibility("Active", "2026-12-11", "1000.00", today),
    ).toMatchObject({ ok: false });
  });
  it("refuses a loan with no balance", () => {
    expect(
      carryForwardEligibility("Active", "2026-12-04", "0.00", today),
    ).toMatchObject({ ok: false });
  });
  it("refuses other statuses", () => {
    for (const s of [
      "Draft",
      "Approved",
      "Paid",
      "RolledOver",
      "Cancelled",
    ] as const) {
      expect(
        carryForwardEligibility(s, "2026-12-04", "1000.00", today),
        s,
      ).toMatchObject({ ok: false });
    }
  });
});

// phase 10
describe("compareMoney", () => {
  it("compares exactly", () => {
    expect(compareMoney("10.00", "9.99")).toBeGreaterThan(0);
    expect(compareMoney("9.99", "10.00")).toBeLessThan(0);
    expect(compareMoney("0.30", "0.3")).toBe(0);
    expect(compareMoney("1000000.00", "999999.99")).toBeGreaterThan(0);
  });
});

describe("pngDateOf", () => {
  it("gives the calendar date in PNG time", () => {
    expect(pngDateOf(new Date("2026-12-02T14:00:00Z"))).toBe("2026-12-03");
    expect(pngDateOf(new Date("2026-12-02T13:59:59Z"))).toBe("2026-12-02");
  });
});

describe("approvalTimestamp", () => {
  const now = new Date("2026-12-10T05:30:00Z");
  it("today keeps the real time", () => {
    expect(approvalTimestamp("2026-12-10", "2026-12-10", now)).toBe(now);
  });
  it("a past date is noon PNG time on that day", () => {
    const t = approvalTimestamp("2026-12-03", "2026-12-10", now);
    expect(t.toISOString()).toBe("2026-12-03T02:00:00.000Z");
    expect(pngDateOf(t)).toBe("2026-12-03");
  });
});
