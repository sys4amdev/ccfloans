// src/app/(dashboard)/clients/[id]/page.tsx

import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientAccounts, clients, loans, transactions } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  displayStatus,
  outstandingBalance,
  sumAmounts,
  todayPng,
} from "@/lib/calculations";
import { formatDate, formatKina, maskAccountNumber } from "@/lib/utils";
import {
  AccountFormDialog,
  AccountRowActions,
} from "@/components/client-accounts";
import {
  ArchiveClientButton,
  RevealAccountNumber,
} from "@/components/client-actions";
import { getDocuments } from "@/lib/documents";
import { DocumentList } from "@/components/document-list";
import { DocumentUploadForm } from "@/components/document-upload";
import { EmailHistory } from "@/components/email-history";
import { ClientFormDialog } from "@/components/forms/client-form";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { MoveDownLeft } from "lucide-react";

export default function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ClientProfile params={params} />
    </Suspense>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b py-3 last:border-0 sm:grid-cols-3 sm:gap-3">
      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">
        {label}
      </dt>
      <dd className="min-w-0 whitespace-pre-wrap wrap-break-word text-sm sm:col-span-2 sm:text-base">
        {value || "—"}
      </dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-xs font-medium leading-snug text-muted-foreground sm:text-sm">
          {label}
        </CardTitle>
      </CardHeader>

      <CardContent className="px-4 pb-4 sm:px-5 sm:pb-5">
        <p className="wrap-break-word text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

async function ClientProfile({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client] = await db.select().from(clients).where(eq(clients.id, id));
  if (!client) notFound();

  const accounts = await db
    .select()
    .from(clientAccounts)
    .where(eq(clientAccounts.clientId, id))
    .orderBy(desc(clientAccounts.isPrimary), asc(clientAccounts.createdAt));

  const clientLoans = await db
    .select()
    .from(loans)
    .where(eq(loans.clientId, id))
    .orderBy(desc(loans.issuedAt), desc(loans.cycleNumber));

  const txs = await db
    .select({
      id: transactions.id,
      loanId: transactions.loanId,
      type: transactions.type,
      amount: transactions.amount,
      paymentMethod: transactions.paymentMethod,
      referenceNumber: transactions.referenceNumber,
      transactionDate: transactions.transactionDate,
      reversedAt: transactions.reversedAt,
    })
    .from(transactions)
    .innerJoin(loans, eq(transactions.loanId, loans.id))
    .where(eq(loans.clientId, id))
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt));

  const docRows = await getDocuments({ clientId: id });
  const allRepayments = txs.filter((t) => t.type === "Repayment");
  const repayments = allRepayments.filter((t) => !t.reversedAt); // reversed payments never count
  const totalLent = sumAmounts(
    txs.filter((t) => t.type === "Disbursement").map((t) => t.amount),
  );
  const totalRepaid = sumAmounts(repayments.map((t) => t.amount));
  const repaidFor = (loanId: string) =>
    sumAmounts(
      repayments.filter((r) => r.loanId === loanId).map((r) => r.amount),
    );

  const totalOutstanding = sumAmounts(
    clientLoans
      .filter((l) => l.status === "Active" || l.status === "Overdue")
      .map((l) => outstandingBalance(l.totalDue, repaidFor(l.id))),
  );

  const archived = client.archivedAt !== null;
  const today = todayPng();

  return (
    <div className="w-full min-w-0 space-y-6 sm:space-y-8">
      {/* Client heading and actions */}
      <section className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="wrap-break-word text-2xl font-bold tracking-tight sm:text-3xl">
                {client.fullName}
              </h1>
              <Badge variant={archived ? "secondary" : "outline"}>
                {archived ? "Archived" : "Active"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Client profile and financial activity
            </p>
          </div>

          {!archived && (
            <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              <Button
                variant="slide"
                nativeButton={false}
                className="w-full sm:w-auto"
                render={
                  <Link href={`/en/new-loan?clientId=${client.id}`}>
                    New Loan <MoveDownLeft />
                  </Link>
                }
              />

              <ClientFormDialog
                mode="edit"
                client={{
                  id: client.id,
                  fullName: client.fullName,
                  phone: client.phone,
                  email: client.email ?? "",
                  address: client.address ?? "",
                  company: client.company ?? "",
                  location: client.location ?? "",
                  notes: client.notes ?? "",
                }}
              />

              <ArchiveClientButton id={client.id} name={client.fullName} />
            </div>
          )}
        </div>
      </section>

      {/* Financial summary */}
      <section
        aria-label="Client financial summary"
        className="grid grid-cols-2 gap-3 lg:grid-cols-3 sm:gap-4"
      >
        <Stat label="Money Lent" value={formatKina(totalLent)} />
        <Stat label="Amount Repaid" value={formatKina(totalRepaid)} />
        <Stat
          label="Outstanding Balance"
          value={formatKina(totalOutstanding)}
        />
      </section>

      {/* Client details */}
      <Card className="min-w-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Client Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <Detail label="Phone" value={client.phone} />
            <Detail label="Email" value={client.email} />
            <Detail label="Address" value={client.address} />
            <Detail label="Company" value={client.company} />
            <Detail label="Location" value={client.location} />
            <Detail label="Notes" value={client.notes} />
            <Detail label="Registered" value={formatDate(client.createdAt)} />
            <Detail label="Last updated" value={formatDate(client.updatedAt)} />
            {archived && (
              <Detail label="Archived" value={formatDate(client.archivedAt!)} />
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Bank accounts */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Bank Accounts
            </h2>
            <p className="text-sm text-muted-foreground">
              Client&apos;s registered bank accounts.
            </p>
          </div>

          {!archived && (
            <AccountFormDialog
              mode="add"
              clientId={client.id}
              isFirst={accounts.length === 0}
            />
          )}
        </div>

        {accounts.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No bank accounts recorded. Cash payments do not need one.
          </p>
        ) : (
          <>
            {/* Mobile bank account cards */}
            <div className="grid gap-3 md:hidden">
              {accounts.map((a) => {
                const masked = maskAccountNumber(a.accountNumber);
                return (
                  <div
                    key={a.id}
                    className="space-y-3 rounded-xl border bg-card p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{a.bankName}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {a.accountName}
                        </p>
                      </div>
                      {a.isPrimary && (
                        <Badge variant="outline" className="shrink-0">
                          Primary
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t pt-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          Account Number
                        </p>
                        <div className="mt-1 text-sm font-mono">
                          <RevealAccountNumber
                            accountId={a.id}
                            masked={masked}
                          />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Branch</p>
                        <p className="mt-1 wrap-break-word text-sm">
                          {a.branch || "—"}
                        </p>
                      </div>
                    </div>

                    {!archived && (
                      <div className="border-t pt-3">
                        <AccountRowActions
                          isPrimary={a.isPrimary}
                          account={{
                            id: a.id,
                            bankName: a.bankName,
                            accountName: a.accountName,
                            branch: a.branch ?? "",
                            maskedNumber: masked,
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop bank account table */}
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bank</TableHead>
                    <TableHead>Account name</TableHead>
                    <TableHead>Account number</TableHead>
                    <TableHead>Branch</TableHead>
                    {!archived && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((a) => {
                    const masked = maskAccountNumber(a.accountNumber);
                    return (
                      <TableRow key={a.id}>
                        <TableCell>
                          {a.bankName}{" "}
                          {a.isPrimary && (
                            <Badge variant="outline">Primary</Badge>
                          )}
                        </TableCell>
                        <TableCell>{a.accountName}</TableCell>
                        <TableCell>
                          <RevealAccountNumber
                            accountId={a.id}
                            masked={masked}
                          />
                        </TableCell>
                        <TableCell>{a.branch || "—"}</TableCell>
                        {!archived && (
                          <TableCell>
                            <AccountRowActions
                              isPrimary={a.isPrimary}
                              account={{
                                id: a.id,
                                bankName: a.bankName,
                                accountName: a.accountName,
                                branch: a.branch ?? "",
                                maskedNumber: masked,
                              }}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {/* Loan history */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Loan History</h2>
          <p className="text-sm text-muted-foreground">
            All loans associated with this client.
          </p>
        </div>

        {clientLoans.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No loans yet.
          </p>
        ) : (
          <>
            {/* Mobile loan cards */}
            <div className="grid gap-3 md:hidden">
              {clientLoans.map((l) => {
                const showBalance =
                  l.status === "Active" ||
                  l.status === "Overdue" ||
                  l.status === "Paid";
                const repaid = repaidFor(l.id);
                return (
                  <div
                    key={l.id}
                    className="space-y-3 rounded-xl border bg-card p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/en/loans/${l.id}`}
                          className="font-mono text-sm font-semibold underline underline-offset-4"
                        >
                          #{l.id.slice(0, 8)}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Cycle {l.cycleNumber}
                        </p>
                      </div>
                      <StatusBadge
                        status={displayStatus(l.status, l.dueAt, today)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t pt-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Money Lent
                        </p>
                        <p className="mt-1 text-sm font-semibold tabular-nums">
                          {formatKina(l.principalAmount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Total Due
                        </p>
                        <p className="mt-1 text-sm font-semibold tabular-nums">
                          {formatKina(l.totalDue)}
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
                          Outstanding Balance
                        </p>
                        <p className="mt-1 text-sm font-medium tabular-nums">
                          {showBalance
                            ? formatKina(outstandingBalance(l.totalDue, repaid))
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t pt-3">
                      <span className="text-xs text-muted-foreground">
                        Due: {formatDate(l.dueAt)}
                      </span>
                      <Link
                        href={`/en/loans/${l.id}`}
                        className="text-xs font-medium underline underline-offset-4"
                      >
                        View Loan →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop loan table */}
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan ID</TableHead>
                    <TableHead>Cycle</TableHead>
                    <TableHead>Money Lent</TableHead>
                    <TableHead>Total Due</TableHead>
                    <TableHead>Amount Repaid</TableHead>
                    <TableHead>Outstanding Balance</TableHead>
                    <TableHead>Loan Due Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clientLoans.map((l) => {
                    const showBalance =
                      l.status === "Active" ||
                      l.status === "Overdue" ||
                      l.status === "Paid";
                    const repaid = repaidFor(l.id);
                    return (
                      <TableRow key={l.id}>
                        <TableCell>
                          <Link
                            href={`/en/loans/${l.id}`}
                            className="font-mono underline"
                          >
                            {l.id.slice(0, 8)}
                          </Link>
                        </TableCell>
                        <TableCell>{l.cycleNumber}</TableCell>
                        <TableCell>{formatKina(l.principalAmount)}</TableCell>
                        <TableCell>{formatKina(l.totalDue)}</TableCell>
                        <TableCell>{formatKina(repaid)}</TableCell>
                        <TableCell>
                          {showBalance
                            ? formatKina(outstandingBalance(l.totalDue, repaid))
                            : "—"}
                        </TableCell>
                        <TableCell>{formatDate(l.dueAt)}</TableCell>
                        <TableCell>
                          <StatusBadge
                            status={displayStatus(l.status, l.dueAt, today)}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {/* Repayment history */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Repayment History
          </h2>
          <p className="text-sm text-muted-foreground">
            Payments and transaction records.
          </p>
        </div>

        {allRepayments.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <>
            {/* Mobile repayment cards */}
            <div className="grid gap-3 md:hidden">
              {allRepayments.map((r) => (
                <div
                  key={r.id}
                  className="space-y-3 rounded-xl border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">
                        {formatDate(r.transactionDate)}
                      </p>
                      <Link
                        href={`/en/loans/${r.loanId}`}
                        className="mt-1 block font-mono text-xs text-muted-foreground underline underline-offset-4"
                      >
                        Loan #{r.loanId.slice(0, 8)}
                      </Link>
                    </div>

                    <div className="text-right">
                      {r.reversedAt ? (
                        <>
                          <p className="text-sm text-muted-foreground line-through">
                            {formatKina(r.amount)}
                          </p>
                          <Badge variant="outline">Reversed</Badge>
                        </>
                      ) : (
                        <p className="text-sm font-semibold tabular-nums">
                          {formatKina(r.amount)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t pt-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Method</p>
                      <p className="mt-1 wrap-break-word text-sm">
                        {r.paymentMethod}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Reference</p>
                      <p className="mt-1 wrap-break-word text-sm font-mono">
                        {r.referenceNumber || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop repayment table */}
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Loan ID</TableHead>
                    <TableHead>Amount Repaid</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allRepayments.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{formatDate(r.transactionDate)}</TableCell>
                      <TableCell>
                        <Link
                          href={`/en/loans/${r.loanId}`}
                          className="font-mono underline"
                        >
                          {r.loanId.slice(0, 8)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {r.reversedAt ? (
                          <>
                            <span className="text-muted-foreground line-through">
                              {formatKina(r.amount)}
                            </span>{" "}
                            <Badge variant="outline">Reversed</Badge>
                          </>
                        ) : (
                          formatKina(r.amount)
                        )}
                      </TableCell>
                      <TableCell>{r.paymentMethod}</TableCell>
                      <TableCell>{r.referenceNumber || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {/* Documents */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Documents</h2>
          <p className="text-sm text-muted-foreground">
            Client agreements and supporting documents.
          </p>
        </div>

        <DocumentList docs={docRows} showLoan />

        <DocumentUploadForm
          clientId={client.id}
          types={["Loan Agreement", "Approval Evidence", "Other"]}
          loans={clientLoans.map((l) => ({
            id: l.id,
            label: `Loan ${l.id.slice(0, 8)} · ${formatKina(l.principalAmount)} · ${l.status}`,
          }))}
        />

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Receipts and bank transfer proofs are added on the loan page, next to
          the payment.
        </p>
      </section>

      {/* Email history */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Email History
          </h2>
          <p className="text-sm text-muted-foreground">
            Previous email communications with this client.
          </p>
        </div>
        <EmailHistory clientId={client.id} />
      </section>
    </div>
  );
}
