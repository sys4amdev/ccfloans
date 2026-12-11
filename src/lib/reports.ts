// src/lib/reports.ts

import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lt,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, clients, loans, transactions } from "@/lib/db/schema";
import { notReversed } from "@/lib/transactions";
import {
  compareMoney,
  daysBetween,
  displayStatus,
  DUE_SOON_DAYS,
  outstandingBalance,
  pngDateOf,
  sumAmounts,
  toMoney,
  type LoanStatus,
} from "@/lib/calculations";
import {
  activityLabels,
  pngRangeBounds,
  reportInfo,
  type Column,
  type DateRange,
  type ReportData,
  type ReportKey,
} from "@/lib/report-config";

// ---------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------

async function repaidByLoan(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({
      loanId: transactions.loanId,
      total: sql<string>`sum(${transactions.amount})`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.type, "Repayment"),
        inArray(transactions.loanId, ids),
        notReversed,
      ),
    )
    .groupBy(transactions.loanId);
  return new Map(rows.map((r) => [r.loanId, toMoney(r.total)]));
}

/** Exact decimal sum done by the database (numeric arithmetic, no floating point). */
async function sumTx(
  where: SQL | undefined,
): Promise<{ total: string; n: number }> {
  const [r] = await db
    .select({
      total: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
      n: count(),
    })
    .from(transactions)
    .where(and(where, notReversed));
  return { total: toMoney(r.total), n: r.n };
}

export type OpenLoan = {
  id: string;
  clientId: string;
  clientName: string;
  cycleNumber: number;
  principal: string;
  totalDue: string;
  repaid: string;
  balance: string;
  issuedAt: string;
  dueAt: string;
  status: LoanStatus;
  daysToDue: number;
};

/** Every open loan (Active or Overdue), earliest due date first. Fresh from the database. */
export async function getOpenLoans(today: string): Promise<OpenLoan[]> {
  const rows = await db
    .select({
      id: loans.id,
      clientId: loans.clientId,
      clientName: clients.fullName,
      cycleNumber: loans.cycleNumber,
      principal: loans.principalAmount,
      totalDue: loans.totalDue,
      issuedAt: loans.issuedAt,
      dueAt: loans.dueAt,
      status: loans.status,
    })
    .from(loans)
    .innerJoin(clients, eq(loans.clientId, clients.id))
    .where(inArray(loans.status, ["Active", "Overdue"]))
    .orderBy(asc(loans.dueAt), asc(loans.createdAt));

  const repaid = await repaidByLoan(rows.map((r) => r.id));
  return rows.map((r) => {
    const paid = repaid.get(r.id) ?? "0.00";
    return {
      ...r,
      repaid: paid,
      balance: outstandingBalance(r.totalDue, paid),
      daysToDue: daysBetween(today, r.dueAt),
    };
  });
}

/** Registered clients: active (not archived) and archived. Counted fresh from the database. */
export async function getClientCount(): Promise<{
  active: number;
  archived: number;
}> {
  const [row] = await db
    .select({
      active:
        sql<number>`count(*) filter (where ${clients.archivedAt} is null)`.mapWith(
          Number,
        ),
      archived:
        sql<number>`count(*) filter (where ${clients.archivedAt} is not null)`.mapWith(
          Number,
        ),
    })
    .from(clients);
  return row;
}

// ---------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------

export async function getDashboard(today: string) {
  const [
    open,
    lent,
    collected,
    todays,
    recentRepayments,
    recentLoans,
    clientCounts,
  ] = await Promise.all([
    getOpenLoans(today),
    sumTx(eq(transactions.type, "Disbursement")),
    sumTx(eq(transactions.type, "Repayment")),
    sumTx(
      and(
        eq(transactions.type, "Repayment"),
        eq(transactions.transactionDate, today),
      ),
    ),
    db
      .select({
        id: transactions.id,
        date: transactions.transactionDate,
        amount: transactions.amount,
        method: transactions.paymentMethod,
        loanId: loans.id,
        clientId: clients.id,
        clientName: clients.fullName,
      })
      .from(transactions)
      .innerJoin(loans, eq(transactions.loanId, loans.id))
      .innerJoin(clients, eq(loans.clientId, clients.id))
      .where(and(eq(transactions.type, "Repayment"), notReversed))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(8),
    db
      .select({
        id: loans.id,
        createdAt: loans.createdAt,
        principal: loans.principalAmount,
        totalDue: loans.totalDue,
        dueAt: loans.dueAt,
        status: loans.status,
        clientId: clients.id,
        clientName: clients.fullName,
      })
      .from(loans)
      .innerJoin(clients, eq(loans.clientId, clients.id))
      .orderBy(desc(loans.createdAt))
      .limit(8),
    getClientCount(),
  ]);

  return {
    activeCount: open.length,
    dueSoon: open.filter(
      (l) => l.daysToDue >= 0 && l.daysToDue <= DUE_SOON_DAYS,
    ),
    overdue: open.filter((l) => l.daysToDue < 0),
    outstanding: sumAmounts(open.map((l) => l.balance)),
    lent: lent.total,
    collected: collected.total,
    todays,
    recentRepayments,
    recentLoans,
    clients: clientCounts,
  };
}

// ---------------------------------------------------------------
// Reports
// ---------------------------------------------------------------

type Table = { columns: Column[]; rows: string[][]; totalRow: string[] | null };

const meta = (key: ReportKey) => ({
  title: reportInfo[key].label,
  description: reportInfo[key].description,
});

function make(
  key: ReportKey,
  t: Table,
  limit: number,
  totalCount: number | null,
): ReportData {
  return {
    ...meta(key),
    columns: t.columns,
    rows: t.rows.slice(0, limit),
    totalRow: t.totalRow,
    truncated: t.rows.length > limit,
    totalCount,
  };
}

function openLoanTable(
  list: OpenLoan[],
  today: string,
  extra?: { column: Column; value: (l: OpenLoan) => string },
): Table {
  const columns: Column[] = [
    { label: "Loan ID", kind: "loan" },
    { label: "Client", kind: "text" },
    { label: "Cycle", kind: "int" },
    { label: "Loan Amount", kind: "money" },
    { label: "Total Due", kind: "money" },
    { label: "Amount Repaid", kind: "money" },
    { label: "Outstanding Balance", kind: "money" },
    { label: "Issue Date", kind: "date" },
    { label: "Loan Due Date", kind: "date" },
    ...(extra ? [extra.column] : []),
    { label: "Status", kind: "text" },
  ];
  return {
    columns,
    rows: list.map((l) => [
      l.id,
      l.clientName,
      String(l.cycleNumber),
      l.principal,
      l.totalDue,
      l.repaid,
      l.balance,
      l.issuedAt,
      l.dueAt,
      ...(extra ? [extra.value(l)] : []),
      displayStatus(l.status, l.dueAt, today),
    ]),
    totalRow: [
      "Total",
      "",
      "",
      sumAmounts(list.map((l) => l.principal)),
      sumAmounts(list.map((l) => l.totalDue)),
      sumAmounts(list.map((l) => l.repaid)),
      sumAmounts(list.map((l) => l.balance)),
      "",
      "",
      ...(extra ? [""] : []),
      "",
    ],
  };
}

function txWhere(
  type: "Disbursement" | "Repayment",
  range: DateRange,
  method?: "Cash" | "Bank Transfer",
): SQL | undefined {
  return and(
    eq(transactions.type, type),
    notReversed,
    gte(transactions.transactionDate, range.from),
    lte(transactions.transactionDate, range.to),
    method ? eq(transactions.paymentMethod, method) : undefined,
  );
}

async function transactionDetail(
  key: ReportKey,
  type: "Disbursement" | "Repayment",
  range: DateRange,
  limit: number,
  method: "Cash" | "Bank Transfer" | undefined,
  amountLabel: string,
): Promise<ReportData> {
  const where = txWhere(type, range, method);
  const [rows, totals] = await Promise.all([
    db
      .select({
        date: transactions.transactionDate,
        loanId: loans.id,
        clientName: clients.fullName,
        amount: transactions.amount,
        method: transactions.paymentMethod,
        reference: transactions.referenceNumber,
      })
      .from(transactions)
      .innerJoin(loans, eq(transactions.loanId, loans.id))
      .innerJoin(clients, eq(loans.clientId, clients.id))
      .where(where)
      .orderBy(asc(transactions.transactionDate), asc(transactions.createdAt))
      .limit(limit + 1),
    sumTx(where),
  ]);

  return make(
    key,
    {
      columns: [
        { label: "Date", kind: "date" },
        { label: "Loan ID", kind: "loan" },
        { label: "Client", kind: "text" },
        { label: amountLabel, kind: "money" },
        { label: "Method", kind: "text" },
        { label: "Reference", kind: "text" },
      ],
      rows: rows.map((r) => [
        r.date,
        r.loanId,
        r.clientName,
        r.amount,
        r.method,
        r.reference ?? "",
      ]),
      // The total covers the whole date range, even when only the first rows are shown
      totalRow: ["Total", "", "", totals.total, "", ""],
    },
    limit,
    totals.n,
  );
}

export async function runReport(
  key: ReportKey,
  range: DateRange,
  today: string,
  limit: number,
): Promise<ReportData> {
  switch (key) {
    case "active-loans": {
      const open = await getOpenLoans(today);
      return make(key, openLoanTable(open, today), limit, open.length);
    }

    case "overdue-loans": {
      const list = (await getOpenLoans(today)).filter((l) => l.daysToDue < 0);
      return make(
        key,
        openLoanTable(list, today, {
          column: { label: "Days Overdue", kind: "int" },
          value: (l) => String(-l.daysToDue),
        }),
        limit,
        list.length,
      );
    }

    case "due-soon": {
      const list = (await getOpenLoans(today)).filter(
        (l) => l.daysToDue >= 0 && l.daysToDue <= DUE_SOON_DAYS,
      );
      return make(
        key,
        openLoanTable(list, today, {
          column: { label: "Days Left", kind: "int" },
          value: (l) => String(l.daysToDue),
        }),
        limit,
        list.length,
      );
    }

    case "outstanding": {
      const open = await getOpenLoans(today);
      const groups = new Map<
        string,
        {
          name: string;
          n: number;
          due: string[];
          repaid: string[];
          balance: string[];
        }
      >();
      for (const l of open) {
        const g = groups.get(l.clientId) ?? {
          name: l.clientName,
          n: 0,
          due: [],
          repaid: [],
          balance: [],
        };
        g.n += 1;
        g.due.push(l.totalDue);
        g.repaid.push(l.repaid);
        g.balance.push(l.balance);
        groups.set(l.clientId, g);
      }
      const list = [...groups.values()]
        .map((g) => ({
          name: g.name,
          n: g.n,
          due: sumAmounts(g.due),
          repaid: sumAmounts(g.repaid),
          balance: sumAmounts(g.balance),
        }))
        .sort((a, b) => compareMoney(b.balance, a.balance));
      return make(
        key,
        {
          columns: [
            { label: "Client", kind: "text" },
            { label: "Open Loans", kind: "int" },
            { label: "Total Due", kind: "money" },
            { label: "Amount Repaid", kind: "money" },
            { label: "Outstanding Balance", kind: "money" },
          ],
          rows: list.map((g) => [
            g.name,
            String(g.n),
            g.due,
            g.repaid,
            g.balance,
          ]),
          totalRow: [
            "Total",
            String(open.length),
            sumAmounts(list.map((g) => g.due)),
            sumAmounts(list.map((g) => g.repaid)),
            sumAmounts(list.map((g) => g.balance)),
          ],
        },
        limit,
        list.length,
      );
    }

    case "paid-loans": {
      const { start, endExclusive } = pngRangeBounds(range);
      const found = await db
        .select({
          id: loans.id,
          clientName: clients.fullName,
          cycleNumber: loans.cycleNumber,
          principal: loans.principalAmount,
          totalDue: loans.totalDue,
          issuedAt: loans.issuedAt,
          completedAt: loans.completedAt,
        })
        .from(loans)
        .innerJoin(clients, eq(loans.clientId, clients.id))
        .where(
          and(
            eq(loans.status, "Paid"),
            gte(loans.completedAt, start),
            lt(loans.completedAt, endExclusive),
          ),
        )
        .orderBy(asc(loans.completedAt))
        .limit(limit + 1);

      const complete = found.length <= limit;
      const shown = found.slice(0, limit);
      const repaid = await repaidByLoan(shown.map((r) => r.id));
      const rows = shown.map((r) => [
        r.id,
        r.clientName,
        String(r.cycleNumber),
        r.principal,
        r.totalDue,
        repaid.get(r.id) ?? "0.00",
        r.issuedAt,
        r.completedAt ? pngDateOf(r.completedAt) : "",
      ]);
      return {
        ...meta(key),
        columns: [
          { label: "Loan ID", kind: "loan" },
          { label: "Client", kind: "text" },
          { label: "Cycle", kind: "int" },
          { label: "Loan Amount", kind: "money" },
          { label: "Total Due", kind: "money" },
          { label: "Total Repaid", kind: "money" },
          { label: "Issue Date", kind: "date" },
          { label: "Completed", kind: "date" },
        ],
        rows,
        // Totals are only shown when every row is included
        totalRow: complete
          ? [
              "Total",
              "",
              "",
              sumAmounts(shown.map((r) => r.principal)),
              sumAmounts(shown.map((r) => r.totalDue)),
              sumAmounts(rows.map((r) => r[5])),
              "",
              "",
            ]
          : null,
        truncated: !complete,
        totalCount: null,
      };
    }

    case "money-lent":
      return transactionDetail(
        key,
        "Disbursement",
        range,
        limit,
        undefined,
        "Money Lent",
      );
    case "repayments":
      return transactionDetail(
        key,
        "Repayment",
        range,
        limit,
        undefined,
        "Amount Repaid",
      );
    case "cash-repayments":
      return transactionDetail(
        key,
        "Repayment",
        range,
        limit,
        "Cash",
        "Amount Repaid",
      );
    case "bank-repayments":
      return transactionDetail(
        key,
        "Repayment",
        range,
        limit,
        "Bank Transfer",
        "Amount Repaid",
      );

    case "repayments-by-date": {
      const where = txWhere("Repayment", range);
      const [days, all, cash, bank] = await Promise.all([
        db
          .select({
            date: transactions.transactionDate,
            n: count(),
            total: sql<string>`sum(${transactions.amount})`,
            cash: sql<string>`coalesce(sum(${transactions.amount}) filter (where ${transactions.paymentMethod} = 'Cash'), 0)`,
            bank: sql<string>`coalesce(sum(${transactions.amount}) filter (where ${transactions.paymentMethod} = 'Bank Transfer'), 0)`,
          })
          .from(transactions)
          .where(where)
          .groupBy(transactions.transactionDate)
          .orderBy(asc(transactions.transactionDate))
          .limit(limit + 1),
        sumTx(where),
        sumTx(txWhere("Repayment", range, "Cash")),
        sumTx(txWhere("Repayment", range, "Bank Transfer")),
      ]);
      return make(
        key,
        {
          columns: [
            { label: "Date", kind: "date" },
            { label: "Payments", kind: "int" },
            { label: "Cash", kind: "money" },
            { label: "Bank Transfer", kind: "money" },
            { label: "Total Received", kind: "money" },
          ],
          rows: days.map((d) => [
            d.date,
            String(d.n),
            toMoney(d.cash),
            toMoney(d.bank),
            toMoney(d.total),
          ]),
          totalRow: ["Total", String(all.n), cash.total, bank.total, all.total],
        },
        limit,
        null,
      );
    }

    case "loan-activity": {
      const { start, endExclusive } = pngRangeBounds(range);
      const found = await db
        .select({
          at: auditLogs.createdAt,
          action: auditLogs.action,
          loanId: loans.id,
          clientName: clients.fullName,
          amount: sql<
            string | null
          >`coalesce(${auditLogs.newValues}->>'amount', ${auditLogs.newValues}->>'principalAmount', ${auditLogs.newValues}->>'carriedAmount')`,
        })
        .from(auditLogs)
        .innerJoin(loans, eq(auditLogs.entityId, loans.id))
        .innerJoin(clients, eq(loans.clientId, clients.id))
        .where(
          and(
            eq(auditLogs.entityType, "loan"),
            inArray(auditLogs.action, Object.keys(activityLabels)),
            gte(auditLogs.createdAt, start),
            lt(auditLogs.createdAt, endExclusive),
          ),
        )
        .orderBy(asc(auditLogs.createdAt))
        .limit(limit + 1);

      return make(
        key,
        {
          columns: [
            { label: "When", kind: "datetime" },
            { label: "Event", kind: "text" },
            { label: "Loan ID", kind: "loan" },
            { label: "Client", kind: "text" },
            { label: "Amount", kind: "money" },
          ],
          rows: found.map((r) => [
            r.at.toISOString(),
            activityLabels[r.action] ?? r.action,
            r.loanId,
            r.clientName,
            r.amount && /^\d{1,12}(\.\d{1,2})?$/.test(r.amount)
              ? toMoney(r.amount)
              : "",
          ]),
          totalRow: null,
        },
        limit,
        null,
      );
    }
  }
}
