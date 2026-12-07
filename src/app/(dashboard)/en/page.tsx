// src/app/(dashboard)/admin/page.tsx

import { requireAdmin } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { displayStatus, DUE_SOON_DAYS, todayPng } from "@/lib/calculations";
import { getDashboard, type OpenLoan } from "@/lib/reports";
import { formatDate, formatKina } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function Dashboardpage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Dashboard />
    </Suspense>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function dueText(days: number) {
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days > 1) return `Due in ${days} days`;
  const n = -days;
  return `${n} ${n === 1 ? "day" : "days"} overdue`;
}

function OpenLoanList({
  title,
  loans,
  emptyText,
  reportKey,
}: {
  title: string;
  loans: OpenLoan[];
  emptyText: string;
  reportKey: string;
}) {
  const shown = loans.slice(0, 10);
  return (
    <section className="min-w-0 space-y-3">
      {/* Section heading */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>

        <Link
          href={`/en/reports?report=${reportKey}`}
          className="text-sm font-medium underline underline-offset-4"
        >
          {loans.length > shown.length
            ? `View all ${loans.length} in Reports`
            : "Open in Reports"}
        </Link>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <>
          {/* Mobile layout */}
          <div className="grid gap-3 md:hidden">
            {shown.map((l) => (
              <div
                key={l.id}
                className="space-y-3 rounded-xl border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/en/clients/${l.clientId}`}
                      className="text-sm font-semibold underline underline-offset-4"
                    >
                      {l.clientName}
                    </Link>

                    <Link
                      href={`/en/loans/${l.id}`}
                      className="mt-1 block font-mono text-xs text-muted-foreground underline underline-offset-4"
                    >
                      #{l.id.slice(0, 8)}
                    </Link>
                  </div>

                  <span className="shrink-0 text-right text-xs font-medium text-muted-foreground">
                    {dueText(l.daysToDue)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t pt-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      Outstanding Balance
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {formatKina(l.balance)}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      Loan Due Date
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {formatDate(l.dueAt)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop and tablet table */}
          <div className="hidden overflow-x-auto rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Loan ID</TableHead>
                  <TableHead>Outstanding Balance</TableHead>
                  <TableHead>Loan Due Date</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {shown.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <Link
                        href={`/en/clients/${l.clientId}`}
                        className="underline underline-offset-4"
                      >
                        {l.clientName}
                      </Link>
                    </TableCell>

                    <TableCell>
                      <Link
                        href={`/en/loans/${l.id}`}
                        className="font-mono underline underline-offset-4"
                      >
                        {l.id.slice(0, 8)}
                      </Link>
                    </TableCell>

                    <TableCell className="font-medium tabular-nums">
                      {formatKina(l.balance)}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      {formatDate(l.dueAt)}
                    </TableCell>

                    <TableCell>{dueText(l.daysToDue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}

async function Dashboard() {
  await requireAdmin();
  const today = todayPng();
  const d = await getDashboard(today);

  return (
    <div className="w-full min-w-0 space-y-8">
      {/* Page heading */}
      <section className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Overview of your loan portfolio and daily activities.
        </p>
      </section>

      {/* Summary statistics */}
      <section
        aria-label="Summary"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4"
      >
        <Stat
          label="Active Loans"
          value={String(d.activeCount)}
          hint="Open loans"
        />
        <Stat
          label="Loans Due Soon"
          value={String(d.dueSoon.length)}
          hint={`Due within ${DUE_SOON_DAYS} days`}
        />
        <Stat
          label="Overdue Loans"
          value={String(d.overdue.length)}
          hint="Past due date"
        />
        <Stat
          label="Today's Repayments"
          value={formatKina(d.todays.total)}
          hint={`${d.todays.n} ${d.todays.n === 1 ? "payment" : "payments"} today`}
        />
        <Stat
          label="Total Money Lent"
          value={formatKina(d.lent)}
          hint="Total disbursed"
        />
        <Stat
          label="Repayments Collected"
          value={formatKina(d.collected)}
          hint="All payments recorded"
        />
        <Stat
          label="Outstanding Balance"
          value={formatKina(d.outstanding)}
          hint="Still owed on open loans"
        />
      </section>

      {/* Quick actions */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Quick Actions
          </h2>
          <p className="text-sm text-muted-foreground">
            Common tasks and shortcuts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Button
            className="w-full justify-center"
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/clients?new=1">Register Client</Link>}
          />

          <Button
            className="w-full justify-center"
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/new-loan">Create New Loan</Link>}
          />

          <Button
            className="w-full justify-center"
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/repayments">Record Payment</Link>}
          />
        </div>

        {/* Client search */}
        <form
          method="get"
          action="/en/clients"
          className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row"
        >
          <Input
            name="q"
            placeholder="Search by name, phone or email"
            aria-label="Search clients"
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="outline" className="w-full sm:w-auto">
            Search Clients
          </Button>
        </form>
      </section>

      {/* Loan alerts */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <OpenLoanList
          title="Loans Due Soon"
          loans={d.dueSoon}
          emptyText="No loans are due in the next few days."
          reportKey="due-soon"
        />

        <OpenLoanList
          title="Overdue Loans"
          loans={d.overdue}
          emptyText="No loans are overdue."
          reportKey="overdue-loans"
        />
      </section>

      {/* Recent repayments */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Recent Repayments
            </h2>
            <p className="text-sm text-muted-foreground">
              Latest payments received.
            </p>
          </div>

          <Link
            href="/en/repayments"
            className="text-sm font-medium underline underline-offset-4"
          >
            View all
          </Link>
        </div>

        {d.recentRepayments.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="grid gap-3 md:hidden">
              {d.recentRepayments.map((r) => (
                <div key={r.id} className="rounded-xl border p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{r.clientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.date)}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums">
                      {formatKina(r.amount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                    <Link
                      href={`/en/loans/${r.loanId}`}
                      className="font-mono underline underline-offset-4"
                    >
                      Loan #{r.loanId.slice(0, 8)}
                    </Link>
                    <span>{r.method}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Loan ID</TableHead>
                    <TableHead>Amount Repaid</TableHead>
                    <TableHead>Method</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.recentRepayments.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(r.date)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/en/clients/${r.clientId}`}
                          className="underline underline-offset-4"
                        >
                          {r.clientName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/en/loans/${r.loanId}`}
                          className="font-mono underline underline-offset-4"
                        >
                          {r.loanId.slice(0, 8)}
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {formatKina(r.amount)}
                      </TableCell>
                      <TableCell>{r.method}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {/* Recently created loans */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Recently Created Loans
            </h2>
            <p className="text-sm text-muted-foreground">
              Latest loan applications and records.
            </p>
          </div>

          <Link
            href="/en/loans"
            className="text-sm font-medium underline underline-offset-4"
          >
            View all
          </Link>
        </div>

        {d.recentLoans.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No loans yet.
          </p>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="grid gap-3 md:hidden">
              {d.recentLoans.map((l) => (
                <div key={l.id} className="space-y-3 rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/en/clients/${l.clientId}`}
                        className="text-sm font-semibold underline underline-offset-4"
                      >
                        {l.clientName}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Created {formatDate(l.createdAt)}
                      </p>
                    </div>
                    <StatusBadge
                      status={displayStatus(l.status, l.dueAt, today)}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t pt-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Loan Amount
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums">
                        {formatKina(l.principal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Due</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums">
                        {formatKina(l.totalDue)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t pt-3">
                    <Link
                      href={`/en/loans/${l.id}`}
                      className="font-mono text-xs underline underline-offset-4"
                    >
                      #{l.id.slice(0, 8)}
                    </Link>
                    <Link
                      href={`/en/loans/${l.id}`}
                      className="text-xs font-medium"
                    >
                      View loan →
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Created</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Loan ID</TableHead>
                    <TableHead>Loan Amount</TableHead>
                    <TableHead>Total Due</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.recentLoans.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(l.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/en/clients/${l.clientId}`}
                          className="underline underline-offset-4"
                        >
                          {l.clientName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/en/loans/${l.id}`}
                          className="font-mono underline underline-offset-4"
                        >
                          {l.id.slice(0, 8)}
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {formatKina(l.principal)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatKina(l.totalDue)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={displayStatus(l.status, l.dueAt, today)}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
