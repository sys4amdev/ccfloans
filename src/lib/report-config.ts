// src/lib/report-config.ts

import { addDays, DUE_SOON_DAYS, isValidDate } from "@/lib/calculations";

export const PAGE_ROW_LIMIT = 500;
export const CSV_ROW_LIMIT = 10_000;

export const reportKeys = [
  "active-loans",
  "overdue-loans",
  "due-soon",
  "outstanding",
  "paid-loans",
  "money-lent",
  "repayments",
  "repayments-by-date",
  "cash-repayments",
  "bank-repayments",
  "loan-activity",
] as const;
export type ReportKey = (typeof reportKeys)[number];

export function isReportKey(v: string): v is ReportKey {
  return (reportKeys as readonly string[]).includes(v);
}

export const reportGroups: { title: string; keys: ReportKey[] }[] = [
  {
    title: "Loans",
    keys: [
      "active-loans",
      "overdue-loans",
      "due-soon",
      "outstanding",
      "paid-loans",
    ],
  },
  {
    title: "Money",
    keys: [
      "money-lent",
      "repayments",
      "repayments-by-date",
      "cash-repayments",
      "bank-repayments",
    ],
  },
  { title: "Activity", keys: ["loan-activity"] },
];

export const reportInfo: Record<
  ReportKey,
  { label: string; description: string; ranged: boolean }
> = {
  "active-loans": {
    label: "Active Loans",
    description:
      "Every open loan right now, with what is still owed. This is today's position, so there is no date filter.",
    ranged: false,
  },
  "overdue-loans": {
    label: "Overdue Loans",
    description: "Open loans past their due date, most overdue first.",
    ranged: false,
  },
  "due-soon": {
    label: "Loans Due Soon",
    description: `Open loans due today or within the next ${DUE_SOON_DAYS} days.`,
    ranged: false,
  },
  outstanding: {
    label: "Outstanding Balances",
    description:
      "What each client still owes on their open loans, largest balance first.",
    ranged: false,
  },
  "paid-loans": {
    label: "Paid Loans",
    description:
      "Loans fully repaid during the date range, by the day they were completed.",
    ranged: true,
  },
  "money-lent": {
    label: "Money Lent",
    description:
      "Money actually paid out to clients (recorded disbursements) during the date range. A carried-forward balance is not new money, so it is not counted.",
    ranged: true,
  },
  repayments: {
    label: "Repayments Collected",
    description:
      "All payments received during the date range, by the date the money was received.",
    ranged: true,
  },
  "repayments-by-date": {
    label: "Repayments by Date",
    description:
      "Payments received each day in the date range, split into cash and bank transfer.",
    ranged: true,
  },
  "cash-repayments": {
    label: "Cash Repayments",
    description: "Payments received in cash during the date range.",
    ranged: true,
  },
  "bank-repayments": {
    label: "Bank Transfer Repayments",
    description: "Payments received by bank transfer during the date range.",
    ranged: true,
  },
  "loan-activity": {
    label: "Loan Activity",
    description:
      "A timeline of lending events in the date range: loans created and approved, money paid out, payments received, carry-forwards and cancellations.",
    ranged: true,
  },
};

export const activityLabels: Record<string, string> = {
  "loan.created": "Loan created",
  "loan.approved": "Loan approved",
  "loan.disbursed": "Money paid out",
  "loan.repayment_recorded": "Payment received",
  "loan.paid": "Loan paid in full",
  "loan.cancelled": "Loan cancelled",
  "carryforward.proposed": "Carry-forward proposed",
  "carryforward.cancelled": "Carry-forward proposal cancelled",
  "carryforward.confirmed": "Loan carried forward",
  "loan.created_by_carry_forward": "New loan cycle created",
  "loan.repayment_reversed": "Payment reversed",
  "loan.reopened": "Loan reopened",
};

// ---------- Table shape ----------

export type CellKind = "text" | "money" | "date" | "datetime" | "int" | "loan";
export type Column = { label: string; kind: CellKind };
export type ReportData = {
  title: string;
  description: string;
  columns: Column[];
  rows: string[][];
  totalRow: string[] | null;
  truncated: boolean;
  totalCount: number | null;
};

// ---------- Date ranges (PNG calendar days) ----------

export type DateRange = { from: string; to: string };

export const monthStart = (date: string) => `${date.slice(0, 8)}01`;

export function defaultRange(today: string): DateRange {
  return { from: monthStart(today), to: today };
}

export function parseRange(
  from: string | undefined,
  to: string | undefined,
  today: string,
): { range: DateRange; error: string | null } {
  const fallback = defaultRange(today);
  const f = from?.trim() || fallback.from;
  const t = to?.trim() || fallback.to;
  if (!isValidDate(f) || !isValidDate(t)) {
    return { range: fallback, error: "Enter valid dates." };
  }
  if (f > t) {
    return {
      range: fallback,
      error: "The start date must be on or before the end date.",
    };
  }
  return { range: { from: f, to: t }, error: null };
}

export function presetRanges(
  today: string,
): { label: string; range: DateRange }[] {
  const thisMonth = monthStart(today);
  const lastMonthEnd = addDays(thisMonth, -1);
  return [
    { label: "This month", range: { from: thisMonth, to: today } },
    {
      label: "Last month",
      range: { from: monthStart(lastMonthEnd), to: lastMonthEnd },
    },
    { label: "Last 30 days", range: { from: addDays(today, -29), to: today } },
    {
      label: "This year",
      range: { from: `${today.slice(0, 4)}-01-01`, to: today },
    },
  ];
}

/** Midnight at the start of a PNG calendar day (PNG is UTC+10 all year). */
export function pngDayStart(date: string): Date {
  return new Date(`${date}T00:00:00+10:00`);
}

/** Timestamp bounds for a date range: start inclusive, end exclusive. */
export function pngRangeBounds(range: DateRange): {
  start: Date;
  endExclusive: Date;
} {
  return {
    start: pngDayStart(range.from),
    endExclusive: pngDayStart(addDays(range.to, 1)),
  };
}
