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
