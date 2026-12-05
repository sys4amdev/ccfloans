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
    <div className="grid grid-cols-3 gap-2 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 whitespace-pre-wrap wrap-break-word">
        {value || "—"}
      </dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-bold">{value}</CardContent>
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{client.fullName}</h1>
          <Badge variant={archived ? "secondary" : "outline"}>
            {archived ? "Archived" : "Active"}
          </Badge>
        </div>
        {!archived && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="slide"
              nativeButton={false}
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Money Lent" value={formatKina(totalLent)} />
        <Stat label="Amount Repaid" value={formatKina(totalRepaid)} />
        <Stat
          label="Outstanding Balance"
          value={formatKina(totalOutstanding)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Client Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl>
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

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Bank Accounts</h2>
          {!archived && (
            <AccountFormDialog
              mode="add"
              clientId={client.id}
              isFirst={accounts.length === 0}
            />
          )}
        </div>
        {accounts.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No bank accounts recorded. Cash payments do not need one.
          </p>
        ) : (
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
                      {a.isPrimary && <Badge variant="outline">Primary</Badge>}
                    </TableCell>
                    <TableCell>{a.accountName}</TableCell>
                    <TableCell>
                      <RevealAccountNumber accountId={a.id} masked={masked} />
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
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Loan History</h2>
        {clientLoans.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No loans yet.
          </p>
        ) : (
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
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Repayment History</h2>
        {allRepayments.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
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
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Documents</h2>
        <DocumentList docs={docRows} showLoan />
        <DocumentUploadForm
          clientId={client.id}
          types={["Loan Agreement", "Approval Evidence", "Other"]}
          loans={clientLoans.map((l) => ({
            id: l.id,
            label: `Loan ${l.id.slice(0, 8)} · ${formatKina(l.principalAmount)} · ${l.status}`,
          }))}
        />
        <p className="text-sm text-muted-foreground">
          Receipts and bank transfer proofs are added on the loan page, next to
          the payment.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Email History</h2>
        <EmailHistory clientId={client.id} />
      </section>
    </div>
  );
}
