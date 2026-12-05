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
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Repayments</h1>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Record a Payment</h2>
        <form method="get" className="flex max-w-xl gap-2">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search by client name or phone"
            aria-label="Search open loans"
          />
          <Button variant="secondary" type="submit">
            Search
          </Button>
        </form>
        {q && (
          <Link href="/en/repayments" className="text-sm underline">
            Clear search
          </Link>
        )}

        {open.length === 0 ? (
          <p className="rounded-lg border p-6 text-center text-muted-foreground">
            {q
              ? "No open loans match your search."
              : "No open loans. Loans appear here once money has been paid out."}
          </p>
        ) : (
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
                    .filter((t) => t.loanId === l.id && t.type === "Repayment")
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
                    <TableCell>{formatKina(l.totalDue)}</TableCell>
                    <TableCell>{formatKina(repaid)}</TableCell>
                    <TableCell className="font-semibold">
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
        )}
        {hasMore && (
          <p className="text-sm text-muted-foreground">
            Showing the first {LIMIT} open loans. Use search to find a specific
            client.
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Recent Repayments</h2>
        {recent.length === 0 ? (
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
                  <TableCell>{r.paymentMethod}</TableCell>
                  <TableCell>{r.referenceNumber || "—"}</TableCell>
                  <TableCell>
                    <Link
                      href={`/en/loans/${r.loanId}#documents`}
                      className="underline"
                    >
                      Add or view
                    </Link>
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
