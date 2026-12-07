import Link from "next/link";
import { Suspense } from "react";
import { and, asc, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businessBankAccounts,
  clientAccounts,
  clients,
  loans,
  transactions,
} from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { notReversed } from "@/lib/transactions";
import {
  displayStatus,
  outstandingBalance,
  sumAmounts,
  todayPng,
} from "@/lib/calculations";
import {
  escapeLike,
  formatDate,
  formatKina,
  maskAccountNumber,
} from "@/lib/utils";
import { RepaymentDialog } from "@/components/forms/repayment-form";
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
import { Skeleton } from "@/components/ui/skeleton";

const LIMIT = 100;

export default function RepaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Repayments searchParams={searchParams} />
    </Suspense>
  );
}

async function Repayments({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const today = todayPng();

  const filters: SQL[] = [inArray(loans.status, ["Active", "Overdue"])];
  if (q) {
    const like = `%${escapeLike(q)}%`;
    filters.push(
      or(ilike(clients.fullName, like), ilike(clients.phone, like))!,
    );
  }

  const found = await db
    .select({
      id: loans.id,
      clientId: loans.clientId,
      clientName: clients.fullName,
      totalDue: loans.totalDue,
      dueAt: loans.dueAt,
      issuedAt: loans.issuedAt,
      status: loans.status,
    })
    .from(loans)
    .innerJoin(clients, eq(loans.clientId, clients.id))
    .where(and(...filters))
    .orderBy(asc(loans.dueAt))
    .limit(LIMIT + 1);

  const hasMore = found.length > LIMIT;
  const open = found.slice(0, LIMIT);
  const loanIds = open.map((l) => l.id);
  const clientIds = [...new Set(open.map((l) => l.clientId))];

  const txs = loanIds.length
    ? await db
        .select({
          loanId: transactions.loanId,
          type: transactions.type,
          amount: transactions.amount,
          transactionDate: transactions.transactionDate,
        })
        .from(transactions)
        .where(and(inArray(transactions.loanId, loanIds), notReversed))
    : [];

  const business = await db
    .select()
    .from(businessBankAccounts)
    .where(eq(businessBankAccounts.isActive, true))
    .orderBy(asc(businessBankAccounts.bankName));
  const businessOptions = business.map((a) => ({
    id: a.id,
    label: `${a.bankName} – ${a.accountName} (${maskAccountNumber(a.accountNumber)})`,
  }));

  const accts = clientIds.length
    ? await db
        .select()
        .from(clientAccounts)
        .where(inArray(clientAccounts.clientId, clientIds))
        .orderBy(desc(clientAccounts.isPrimary), asc(clientAccounts.bankName))
    : [];

  const recent = await db
    .select({
      id: transactions.id,
      loanId: transactions.loanId,
      clientId: loans.clientId,
      clientName: clients.fullName,
      amount: transactions.amount,
      paymentMethod: transactions.paymentMethod,
      referenceNumber: transactions.referenceNumber,
      transactionDate: transactions.transactionDate,
    })
    .from(transactions)
    .innerJoin(loans, eq(transactions.loanId, loans.id))
    .innerJoin(clients, eq(loans.clientId, clients.id))
    .where(and(eq(transactions.type, "Repayment"), notReversed))
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
    .limit(15);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Repayments
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Record loan repayments and track recent transactions.
        </p>
      </div>

      {/* Record a payment */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold sm:text-xl">Record a Payment</h2>
          <p className="text-sm text-muted-foreground">
            Select an open loan to record a repayment.
          </p>
        </div>

        {/* Search */}
        <div className="space-y-2">
          <form
            method="get"
            className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row"
          >
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search by client name or phone"
              aria-label="Search open loans"
              className="h-11 w-full"
            />

            <Button
              variant="secondary"
              type="submit"
              className="h-11 w-full sm:w-auto"
            >
              Search
            </Button>
          </form>

          {q && (
            <Link
              href="/en/repayments"
              className="inline-flex text-sm underline underline-offset-4"
            >
              Clear search
            </Link>
          )}
        </div>

        {/* Open loans */}
        {open.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center sm:p-10">
            <p className="font-medium">
              {q
                ? "No open loans match your search."
                : "No open loans available."}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {q
                ? "Try searching with another client name or phone number."
                : "Loans will appear here once money has been paid out."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile loan cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {open.map((l) => {
                const repaid = sumAmounts(
                  txs
                    .filter((t) => t.loanId === l.id && t.type === "Repayment")
                    .map((t) => t.amount),
                );

                const balance = outstandingBalance(l.totalDue, repaid);

                const disbursedOn =
                  txs.find(
                    (t) => t.loanId === l.id && t.type === "Disbursement",
                  )?.transactionDate ?? l.issuedAt;

                return (
                  <div
                    key={l.id}
                    className="rounded-xl border bg-card p-4 shadow-sm"
                  >
                    {/* Client details and status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/en/clients/${l.clientId}`}
                          className="font-semibold underline-offset-4 hover:underline"
                        >
                          {l.clientName}
                        </Link>

                        <Link
                          href={`/en/loans/${l.id}`}
                          className="block font-mono text-xs text-muted-foreground underline underline-offset-4"
                        >
                          Loan #{l.id.slice(0, 8)}
                        </Link>
                      </div>

                      <div className="shrink-0">
                        <StatusBadge
                          status={displayStatus(l.status, l.dueAt, today)}
                        />
                      </div>
                    </div>

                    {/* Financial summary */}
                    <div className="my-4 grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Total Due
                        </p>
                        <p className="mt-1 font-semibold tabular-nums">
                          {formatKina(l.totalDue)}
                        </p>
                      </div>

                      <div className="rounded-lg bg-muted/50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Outstanding Balance
                        </p>
                        <p className="mt-1 font-bold tabular-nums">
                          {formatKina(balance)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">
                          Amount Repaid
                        </p>
                        <p className="mt-1 text-sm font-medium tabular-nums">
                          {formatKina(repaid)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">
                          Due Date
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {formatDate(l.dueAt)}
                        </p>
                      </div>
                    </div>

                    {/* Record repayment action */}
                    <div className="border-t pt-3">
                      <RepaymentDialog
                        compact
                        loanId={l.id}
                        clientName={l.clientName}
                        balance={balance}
                        minDate={disbursedOn}
                        today={today}
                        businessAccounts={businessOptions}
                        clientAccounts={accts
                          .filter((a) => a.clientId === l.clientId)
                          .map((a) => ({
                            id: a.id,
                            label: `${a.bankName} – ${a.accountName} (${maskAccountNumber(a.accountNumber)})`,
                          }))}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop and tablet loan table */}
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Loan ID</TableHead>
                      <TableHead>Total Due</TableHead>
                      <TableHead>Amount Repaid</TableHead>
                      <TableHead>Outstanding Balance</TableHead>
                      <TableHead>Loan Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {open.map((l) => {
                      const repaid = sumAmounts(
                        txs
                          .filter(
                            (t) => t.loanId === l.id && t.type === "Repayment",
                          )
                          .map((t) => t.amount),
                      );

                      const balance = outstandingBalance(l.totalDue, repaid);

                      const disbursedOn =
                        txs.find(
                          (t) => t.loanId === l.id && t.type === "Disbursement",
                        )?.transactionDate ?? l.issuedAt;

                      return (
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
                              className="font-mono text-xs underline underline-offset-4"
                            >
                              {l.id.slice(0, 8)}
                            </Link>
                          </TableCell>

                          <TableCell className="tabular-nums">
                            {formatKina(l.totalDue)}
                          </TableCell>

                          <TableCell className="tabular-nums">
                            {formatKina(repaid)}
                          </TableCell>

                          <TableCell className="font-semibold tabular-nums">
                            {formatKina(balance)}
                          </TableCell>

                          <TableCell>{formatDate(l.dueAt)}</TableCell>

                          <TableCell>
                            <StatusBadge
                              status={displayStatus(l.status, l.dueAt, today)}
                            />
                          </TableCell>

                          <TableCell>
                            <RepaymentDialog
                              compact
                              loanId={l.id}
                              clientName={l.clientName}
                              balance={balance}
                              minDate={disbursedOn}
                              today={today}
                              businessAccounts={businessOptions}
                              clientAccounts={accts
                                .filter((a) => a.clientId === l.clientId)
                                .map((a) => ({
                                  id: a.id,
                                  label: `${a.bankName} – ${a.accountName} (${maskAccountNumber(a.accountNumber)})`,
                                }))}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}

        {/* Pagination information */}
        {hasMore && (
          <p className="text-xs text-muted-foreground sm:text-sm">
            Showing the first {LIMIT} open loans. Use search to find a specific
            client.
          </p>
        )}
      </section>

      {/* Recent repayments */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold sm:text-xl">
            Recent Repayments
          </h2>
          <p className="text-sm text-muted-foreground">
            View recently recorded loan payments.
          </p>
        </div>

        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center">
            <p className="font-medium">No payments recorded yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Recorded repayments will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile repayment cards */}
            <div className="space-y-3 md:hidden">
              {recent.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border bg-card p-4 shadow-sm"
                >
                  {/* Client and amount */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <Link
                        href={`/en/clients/${r.clientId}`}
                        className="font-semibold underline-offset-4 hover:underline"
                      >
                        {r.clientName}
                      </Link>

                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.transactionDate)}
                      </p>
                    </div>

                    <p className="shrink-0 text-base font-bold tabular-nums">
                      {formatKina(r.amount)}
                    </p>
                  </div>

                  {/* Transaction details */}
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Loan ID</p>
                      <Link
                        href={`/en/loans/${r.loanId}`}
                        className="mt-1 block font-mono text-xs underline underline-offset-4"
                      >
                        {r.loanId.slice(0, 8)}
                      </Link>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground">
                        Payment Method
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {r.paymentMethod}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <p className="text-xs text-muted-foreground">
                        Reference Number
                      </p>
                      <p className="mt-1 break-all text-sm">
                        {r.referenceNumber || "—"}
                      </p>
                    </div>
                  </div>

                  {/* Receipt link */}
                  <div className="mt-3 border-t pt-3">
                    <Link
                      href={`/en/loans/${r.loanId}#documents`}
                      className="inline-flex items-center text-sm font-medium underline underline-offset-4"
                    >
                      Add or view receipt
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop repayment table */}
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Loan ID</TableHead>
                      <TableHead>Amount Repaid</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Receipt</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {recent.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{formatDate(r.transactionDate)}</TableCell>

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
                            className="font-mono text-xs underline underline-offset-4"
                          >
                            {r.loanId.slice(0, 8)}
                          </Link>
                        </TableCell>

                        <TableCell className="font-semibold tabular-nums">
                          {formatKina(r.amount)}
                        </TableCell>

                        <TableCell>{r.paymentMethod}</TableCell>

                        <TableCell>{r.referenceNumber || "—"}</TableCell>

                        <TableCell>
                          <Link
                            href={`/en/loans/${r.loanId}#documents`}
                            className="underline underline-offset-4"
                          >
                            Add or view
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
