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
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          href={`/en/reports?report=${reportKey}`}
          className="text-sm underline"
        >
          {loans.length > shown.length
            ? `View all ${loans.length} in Reports`
            : "Open in Reports"}
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-lg border p-4 text-muted-foreground">
          {emptyText}
        </p>
      ) : (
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
                    className="underline"
                  >
                    {l.clientName}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link
                    href={`/en/loans/${l.id}`}
                    className="font-mono underline"
                  >
                    {l.id.slice(0, 8)}
                  </Link>
                </TableCell>
                <TableCell>{formatKina(l.balance)}</TableCell>
                <TableCell>{formatDate(l.dueAt)}</TableCell>
                <TableCell>{dueText(l.daysToDue)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

async function Dashboard() {
  await requireAdmin();
  const today = todayPng();
  const d = await getDashboard(today);

  return (
    <div className="space-y-8 space-x-4">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <section
        aria-label="Summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Stat
          label="Active Loans"
          value={String(d.activeCount)}
          hint="Open loans, including due soon and overdue"
        />
        <Stat
          label="Loans Due Soon"
          value={String(d.dueSoon.length)}
          hint={`Due within ${DUE_SOON_DAYS} days`}
        />
        <Stat
          label="Overdue Loans"
          value={String(d.overdue.length)}
          hint="Past the loan due date"
        />
        <Stat
          label="Today's Repayments"
          value={formatKina(d.todays.total)}
          hint={`${d.todays.n} ${d.todays.n === 1 ? "payment" : "payments"} today`}
        />
        <Stat
          label="Total Money Lent"
          value={formatKina(d.lent)}
          hint="Money actually paid out"
        />
        <Stat
          label="Total Repayments Collected"
          value={formatKina(d.collected)}
          hint="All payments recorded"
        />
        <Stat
          label="Total Outstanding Balance"
          value={formatKina(d.outstanding)}
          hint="Still owed on open loans"
        />
      </section>

      <section aria-label="Quick actions" className="space-y-3">
        <h2 className="text-lg font-semibold">Quick Actions</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/clients?new=1">Register Client</Link>}
          />

          <Button
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/new-loan">Create New Loan</Link>}
          />

          <Button
            variant="slide"
            nativeButton={false}
            render={<Link href="/en/repayments">Record Payment</Link>}
          />
        </div>
        <form method="get" action="/en/clients" className="flex max-w-xl gap-2">
          <Input
            name="q"
            placeholder="Search clients by name, phone or email"
            aria-label="Search clients"
          />
          <Button type="submit" variant="outline">
            Search Clients
          </Button>
        </form>
      </section>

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

      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Recent Repayments</h2>
          <Link href="/en/repayments" className="text-sm underline">
            Open Repayments
          </Link>
        </div>
        {d.recentRepayments.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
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
                  <TableCell>{formatDate(r.date)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/en/clients/${r.clientId}`}
                      className="underline"
                    >
                      {r.clientName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/en/loans/${r.loanId}`}
                      className="font-mono underline"
                    >
                      {r.loanId.slice(0, 8)}
                    </Link>
                  </TableCell>
                  <TableCell>{formatKina(r.amount)}</TableCell>
                  <TableCell>{r.method}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Recently Created Loans</h2>
          <Link href="/en/loans" className="text-sm underline">
            Open Loans
          </Link>
        </div>
        {d.recentLoans.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No loans yet.
          </p>
        ) : (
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
                  <TableCell>{formatDate(l.createdAt)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/en/clients/${l.clientId}`}
                      className="underline"
                    >
                      {l.clientName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/en/loans/${l.id}`}
                      className="font-mono underline"
                    >
                      {l.id.slice(0, 8)}
                    </Link>
                  </TableCell>
                  <TableCell>{formatKina(l.principal)}</TableCell>
                  <TableCell>{formatKina(l.totalDue)}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={displayStatus(l.status, l.dueAt, today)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
