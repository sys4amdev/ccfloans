// src/lib/calculations.ts

import Decimal from "decimal.js";
import type { loanStatuses } from "@/lib/db/schema";

/**
 * ROUNDING POLICY: all money is rounded to 2 decimal places, half-up
 * (35.035 -> 35.04). Interest is rounded once, on the interest amount.
 * Do not change this without a decision: finalized loans store their results.
 */
const D = Decimal.clone({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export const DEFAULT_RATE = "35";
export const DEFAULT_DURATION_DAYS = 14;
export const TERMS_VERSION = "flat-v1";
export const DUE_SOON_DAYS = 3;

export type LoanStatus = (typeof loanStatuses)[number];
export type DisplayStatus = LoanStatus | "Due Soon";

// ---------- Money (strings in, strings out, never floats) ----------

export function calculateLoan(principal: string, ratePercent: string) {
  const p = new D(principal).toDecimalPlaces(2, D.ROUND_HALF_UP);
  const r = new D(ratePercent);
  const interest = p.mul(r).div(100).toDecimalPlaces(2, D.ROUND_HALF_UP);
  return {
    principal: p.toFixed(2),
    interestRate: r.toFixed(2),
    interestAmount: interest.toFixed(2),
    totalDue: p.plus(interest).toFixed(2),
  };
}

export function sumAmounts(values: string[]): string {
  return values.reduce((acc, v) => acc.plus(new D(v)), new D(0)).toFixed(2);
}

export function outstandingBalance(totalDue: string, repaid: string): string {
  return new D(totalDue).minus(new D(repaid)).toFixed(2);
}

// ---------- Dates ('YYYY-MM-DD' strings, no time zones involved) ----------

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const year = Number(s.slice(0, 4));
  if (year < 2000 || year > 2100) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** Today's date in PNG time, as 'YYYY-MM-DD' */
export function todayPng(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Pacific/Port_Moresby",
  });
}

// ---------- Status ----------

const TRANSITIONS: Record<LoanStatus, LoanStatus[]> = {
  Draft: ["Approved", "Cancelled"],
  Approved: ["Active", "Cancelled"],
  Active: ["Overdue", "Paid", "RolledOver"],
  Overdue: ["Paid", "RolledOver"],
  Paid: [],
  RolledOver: [],
  Cancelled: [],
};

export function canTransition(from: LoanStatus, to: LoanStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Overdue and Due Soon are worked out when shown, not stored. */
export function displayStatus(
  status: LoanStatus,
  dueAt: string,
  today: string,
): DisplayStatus {
  if (status !== "Active" && status !== "Overdue") return status;
  const days = daysBetween(today, dueAt);
  if (days < 0) return "Overdue";
  if (days <= DUE_SOON_DAYS) return "Due Soon";
  return "Active";
}

// ---------- Phase 6 ----------
/** Round a validated amount string to 2 decimal places (half-up). */
export function toMoney(value: string): string {
  return new D(value).toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2);
}

export type Allocation =
  | {
      ok: true;
      balanceBefore: string;
      balanceAfter: string;
      fullyPaid: boolean;
    }
  | { ok: false; reason: "invalid" | "overpayment"; balanceBefore: string };

/**
 * REPAYMENT ALLOCATION POLICY: a repayment is applied in full to one loan.
 * It must be more than zero, have at most 2 decimal places, and not exceed
 * the outstanding balance (no overpayments). The loan is fully paid only
 * when the balance after the payment is exactly 0.00.
 */
export function allocateRepayment(
  totalDue: string,
  repaidSoFar: string,
  amount: string,
): Allocation {
  const before = new D(totalDue).minus(new D(repaidSoFar));
  const balanceBefore = before.toFixed(2);

  let pay: Decimal;
  try {
    pay = new D(amount);
  } catch {
    return { ok: false, reason: "invalid", balanceBefore };
  }
  if (!pay.isFinite() || pay.lte(0) || pay.decimalPlaces() > 2) {
    return { ok: false, reason: "invalid", balanceBefore };
  }
  if (pay.gt(before)) {
    return { ok: false, reason: "overpayment", balanceBefore };
  }
  const after = before.minus(pay);
  return {
    ok: true,
    balanceBefore,
    balanceAfter: after.toFixed(2),
    fullyPaid: after.isZero(),
  };
}

// phase 7.
export type Eligibility = { ok: true } | { ok: false; reason: string };

/** A loan can be carried forward only when it is open, due, and still owes money. */
export function carryForwardEligibility(
  status: LoanStatus,
  dueAt: string,
  balance: string,
  today: string,
): Eligibility {
  if (status !== "Active" && status !== "Overdue") {
    return { ok: false, reason: "Only active loans can be carried forward." };
  }
  if (new D(balance).lte(0)) {
    return { ok: false, reason: "This loan has no outstanding balance." };
  }
  if (daysBetween(today, dueAt) > 0) {
    return { ok: false, reason: "This loan is not due yet." };
  }
  return { ok: true };
}

// phase 8
export function isPositiveAmount(value: string): boolean {
  return new D(value).gt(0);
}

// phase 10
/** Compare two money strings: negative if a < b, 0 if equal, positive if a > b. */
export function compareMoney(a: string, b: string): number {
  return new D(a).comparedTo(new D(b));
}

/** A timestamp's calendar date in PNG time, as 'YYYY-MM-DD' */
export function pngDateOf(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Pacific/Port_Moresby" });
}

// phase 11b
/** Whether a payment can be reversed. The status rules live here so the page and the server agree. */
export function reversalCheck(i: {
  loanStatus: LoanStatus;
  txType: string;
  alreadyReversed: boolean;
}): Eligibility {
  if (i.txType !== "Repayment")
    return { ok: false, reason: "Only repayments can be reversed." };
  if (i.alreadyReversed)
    return { ok: false, reason: "This payment has already been reversed." };
  if (i.loanStatus === "RolledOver") {
    return {
      ok: false,
      reason:
        "This loan has been carried forward, so its payments cannot be reversed here.",
    };
  }
  if (
    i.loanStatus !== "Active" &&
    i.loanStatus !== "Overdue" &&
    i.loanStatus !== "Paid"
  ) {
    return {
      ok: false,
      reason: "Payments can only be reversed on active or paid loans.",
    };
  }
  return { ok: true };
}

/**
 * The time to store for an approval on a given PNG calendar date.
 * Today keeps the real time. A past date is stored as noon PNG time on that day,
 * so the date stays the same in every time zone.
 */
export function approvalTimestamp(
  date: string,
  today: string,
  now: Date = new Date(),
): Date {
  return date === today ? now : new Date(`${date}T12:00:00+10:00`);
}
