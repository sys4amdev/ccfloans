import { describe, expect, it } from "vitest";
import {
  canTransition,
  outstandingBalance,
  reversalCheck,
  sumAmounts,
} from "../lib/calculations";
import { activityLabels } from "../lib/report-config";
import { reverseRepaymentSchema } from "../lib/validations";

describe("reversalCheck", () => {
  const ok = {
    loanStatus: "Active" as const,
    txType: "Repayment",
    alreadyReversed: false,
  };

  it("allows reversing a payment on an open or paid loan", () => {
    for (const loanStatus of ["Active", "Overdue", "Paid"] as const) {
      expect(reversalCheck({ ...ok, loanStatus }), loanStatus).toEqual({
        ok: true,
      });
    }
  });
  it("refuses a disbursement", () => {
    expect(reversalCheck({ ...ok, txType: "Disbursement" })).toMatchObject({
      ok: false,
    });
  });
  it("refuses a payment that is already reversed", () => {
    expect(reversalCheck({ ...ok, alreadyReversed: true })).toMatchObject({
      ok: false,
    });
  });
  it("refuses payments on a carried-forward loan", () => {
    const r = reversalCheck({ ...ok, loanStatus: "RolledOver" });
    expect(r).toMatchObject({ ok: false });
    expect(r.ok === false && r.reason).toMatch(/carried forward/);
  });
  it("refuses other statuses", () => {
    for (const loanStatus of ["Draft", "Approved", "Cancelled"] as const) {
      expect(reversalCheck({ ...ok, loanStatus }), loanStatus).toMatchObject({
        ok: false,
      });
    }
  });
  it("does not change the normal status rules", () => {
    expect(canTransition("Paid", "Active")).toBe(false);
  });
});

describe("balance after a reversal", () => {
  it("a reversed payment no longer counts", () => {
    const live = ["500.00", "350.00", "500.00"];
    expect(outstandingBalance("1350.00", sumAmounts(live))).toBe("0.00");
    // reverse one K500.00 payment
    const after = ["500.00", "350.00"];
    expect(outstandingBalance("1350.00", sumAmounts(after))).toBe("500.00");
  });
});

describe("reversal validation", () => {
  it("needs a reason and the confirmation tick", () => {
    expect(
      reverseRepaymentSchema.safeParse({
        reason: "Wrong amount entered",
        confirmed: true,
      }).success,
    ).toBe(true);
    expect(
      reverseRepaymentSchema.safeParse({ reason: "", confirmed: true }).success,
    ).toBe(false);
    expect(
      reverseRepaymentSchema.safeParse({ reason: "oops", confirmed: true })
        .success,
    ).toBe(false);
    expect(
      reverseRepaymentSchema.safeParse({
        reason: "Wrong amount entered",
        confirmed: false,
      }).success,
    ).toBe(false);
    expect(
      reverseRepaymentSchema.safeParse({
        reason: "x".repeat(501),
        confirmed: true,
      }).success,
    ).toBe(false);
  });
});

describe("activity labels", () => {
  it("names the reversal events", () => {
    expect(activityLabels["loan.repayment_reversed"]).toBe("Payment reversed");
    expect(activityLabels["loan.reopened"]).toBe("Loan reopened");
  });
});
