// src/app/(dashboard)/loans/[id]/page.tsx

import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { RepaymentDialog } from "@/components/forms/repayment-form";
import { CarryForwardSection } from "@/components/carry-forward-section";
import {
  auditLogs,
  businessBankAccounts,
  clientAccounts,
  clients,
  loans,
  transactions,
} from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  displayStatus,
  outstandingBalance,
  sumAmounts,
  todayPng,
  reversalCheck,
} from "@/lib/calculations";
import { ReversePaymentDialog } from "@/components/reverse-payment-dialog";
import { Badge } from "@/components/ui/badge";

import {
  formatDate,
  formatDateTime,
  formatKina,
  maskAccountNumber,
} from "@/lib/utils";
import { getDocuments } from "@/lib/documents";
import { DocLinks, DocumentList } from "@/components/document-list";
import { DocumentUploadForm } from "@/components/document-upload";
import { StatusBadge } from "@/components/status-badge";
import {
  ApproveLoanDialog,
  CancelLoanDialog,
  DisbursementDialog,
} from "@/components/loan-actions";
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
import { EmailSection } from "@/components/email-section";

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 wrap-break-word">{children}</dd>
    </div>
  );
}

const auditLabel = (action: string) => {
  const [group, rest = action] = action.split(".");
  const s = rest.replace(/_/g, " ");
  if (group === "carryforward") return `Carry forward ${s}`;
  if (group === "document") return `Document ${s}`;
  if (group === "email") return `Email ${s}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <LoanDetail params={params} />
    </Suspense>
  );
}

async function LoanDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [loan] = await db.select().from(loans).where(eq(loans.id, id));
  if (!loan) notFound();
  const [client] = await db
    .select({ id: clients.id, fullName: clients.fullName })
    .from(clients)
    .where(eq(clients.id, loan.clientId));

  const txs = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      paymentMethod: transactions.paymentMethod,
      referenceNumber: transactions.referenceNumber,
      transactionDate: transactions.transactionDate,
      notes: transactions.notes,
      bizBank: businessBankAccounts.bankName,
      bizNumber: businessBankAccounts.accountNumber,
      clientBank: clientAccounts.bankName,
      clientNumber: clientAccounts.accountNumber,
      reversedAt: transactions.reversedAt,
      reversalReason: transactions.reversalReason,
    })
    .from(transactions)
    .leftJoin(
      businessBankAccounts,
      eq(transactions.businessBankAccountId, businessBankAccounts.id),
    )
    .leftJoin(
      clientAccounts,
      eq(transactions.clientAccountId, clientAccounts.id),
    )
    .where(eq(transactions.loanId, id))
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt));

  const disbursements = txs.filter((t) => t.type === "Disbursement");
  const repayments = txs.filter((t) => t.type === "Repayment");
  const liveRepayments = repayments.filter((r) => !r.reversedAt); // reversed payments never count
  const totalRepaid = sumAmounts(liveRepayments.map((r) => r.amount));
  const canReverse = reversalCheck({
    loanStatus: loan.status,
    txType: "Repayment",
    alreadyReversed: false,
  }).ok;
  const hasMoneyOut =
    loan.status === "Active" ||
    loan.status === "Overdue" ||
    loan.status === "Paid";
  const balance = hasMoneyOut
    ? outstandingBalance(loan.totalDue, totalRepaid)
    : null;

  const history = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      reason: auditLogs.reason,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(and(eq(auditLogs.entityType, "loan"), eq(auditLogs.entityId, id)))
    .orderBy(desc(auditLogs.createdAt));

  const docRows = await getDocuments({ loanId: id });

  // Account choices are only needed for the disbursement form
  let businessOptions: { id: string; label: string }[] = [];
  let clientOptions: { id: string; label: string }[] = [];
  if (
    loan.status === "Approved" ||
    loan.status === "Active" ||
    loan.status === "Overdue"
  ) {
    const biz = await db
      .select()
      .from(businessBankAccounts)
      .where(eq(businessBankAccounts.isActive, true))
      .orderBy(asc(businessBankAccounts.bankName));
    businessOptions = biz.map((a) => ({
      id: a.id,
      label: `${a.bankName} – ${a.accountName} (${maskAccountNumber(a.accountNumber)})`,
    }));
    const accts = await db
      .select()
      .from(clientAccounts)
      .where(eq(clientAccounts.clientId, loan.clientId))
      .orderBy(desc(clientAccounts.isPrimary), asc(clientAccounts.bankName));
    clientOptions = accts.map((a) => ({
      id: a.id,
      label: `${a.bankName} – ${a.accountName} (${maskAccountNumber(a.accountNumber)})`,
    }));
  }

  const today = todayPng();
  const summary = `${formatKina(loan.principalAmount)} at ${loan.interestRate}%. Total due ${formatKina(loan.totalDue)} by ${formatDate(loan.dueAt)}.`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Loan {loan.id.slice(0, 8)}</h1>
          <StatusBadge status={displayStatus(loan.status, loan.dueAt, today)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {loan.status === "Draft" && (
            <ApproveLoanDialog loanId={loan.id} summary={summary} />
          )}
          {loan.status === "Approved" && (
            <DisbursementDialog
              loanId={loan.id}
              amountLabel={formatKina(loan.principalAmount)}
              today={today}
              businessAccounts={businessOptions}
              clientAccounts={clientOptions}
            />
          )}
          {(loan.status === "Active" || loan.status === "Overdue") &&
            balance !== null && (
              <RepaymentDialog
                loanId={loan.id}
                clientName={client?.fullName ?? ""}
                balance={balance}
                minDate={disbursements[0]?.transactionDate ?? loan.issuedAt}
                today={today}
                businessAccounts={businessOptions}
                clientAccounts={clientOptions}
              />
            )}
          {(loan.status === "Draft" || loan.status === "Approved") && (
            <CancelLoanDialog loanId={loan.id} />
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Loan Terms</CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <Detail label="Loan ID">
                <span className="font-mono text-sm">{loan.id}</span>
              </Detail>
              <Detail label="Client">
                {client ? (
                  <Link href={`/en/clients/${client.id}`} className="underline">
                    {client.fullName}
                  </Link>
                ) : (
                  "—"
                )}
              </Detail>
              <Detail label="Money Lent">
                {formatKina(loan.principalAmount)}
              </Detail>
              <Detail label="Interest Rate">{loan.interestRate}%</Detail>
              <Detail label="Interest Amount">
                {formatKina(loan.interestAmount)}
              </Detail>
              <Detail label="Total Due">
                <strong>{formatKina(loan.totalDue)}</strong>
              </Detail>
              <Detail label="Amount Repaid">{formatKina(totalRepaid)}</Detail>
              <Detail label="Outstanding Balance">
                {balance === null ? (
                  "—"
                ) : (
                  <strong>{formatKina(balance)}</strong>
                )}
              </Detail>
              <Detail label="Issue Date">{formatDate(loan.issuedAt)}</Detail>
              <Detail label="Loan Due Date">{formatDate(loan.dueAt)}</Detail>
              <Detail label="Duration">{loan.durationDays} days</Detail>
              <Detail label="Loan Cycle">{loan.cycleNumber}</Detail>
              <Detail label="Previous Loan">
                {loan.previousLoanId ? (
                  <Link
                    href={`/en/loans/${loan.previousLoanId}`}
                    className="font-mono underline"
                  >
                    {loan.previousLoanId.slice(0, 8)}
                  </Link>
                ) : (
                  "—"
                )}
              </Detail>
              {loan.completedAt && (
                <Detail label="Completed">
                  {formatDateTime(loan.completedAt)}
                </Detail>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Approval</CardTitle>
          </CardHeader>
          <CardContent>
            {loan.approvalConfirmed ? (
              <dl>
                <Detail label="Agreed by">{loan.approvalMethod}</Detail>
                <Detail label="Approved">
                  {loan.approvedAt ? formatDateTime(loan.approvedAt) : "—"}
                </Detail>
                <Detail label="Terms version">{loan.termsVersion}</Detail>
                <Detail label="Evidence files">
                  <DocLinks
                    docs={docRows.filter(
                      (d) => d.documentType === "Approval Evidence",
                    )}
                  />
                </Detail>
              </dl>
            ) : (
              <p className="text-muted-foreground">
                {loan.status === "Cancelled"
                  ? "This loan was cancelled before approval."
                  : "Not approved yet."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
      <CarryForwardSection loan={loan} balance={balance} today={today} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Payout Records</h2>
        {disbursements.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No money has been paid out for this loan yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Paid from</TableHead>
                <TableHead>Paid to</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Proof</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {disbursements.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{formatDate(d.transactionDate)}</TableCell>
                  <TableCell>{formatKina(d.amount)}</TableCell>
                  <TableCell>{d.paymentMethod}</TableCell>
                  <TableCell>
                    {d.bizBank
                      ? `${d.bizBank} ${maskAccountNumber(d.bizNumber ?? "")}`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {d.clientBank
                      ? `${d.clientBank} ${maskAccountNumber(d.clientNumber ?? "")}`
                      : "—"}
                  </TableCell>
                  <TableCell>{d.referenceNumber || "—"}</TableCell>
                  <TableCell>
                    <DocLinks
                      docs={docRows.filter((x) => x.transactionId === d.id)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Repayment History</h2>
        {repayments.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount Repaid</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Received into</TableHead>
                  <TableHead>Paid from</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Correction</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {repayments.map((r) => {
                  const reversed = r.reversedAt !== null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{formatDate(r.transactionDate)}</TableCell>
                      <TableCell
                        className={
                          reversed
                            ? "text-muted-foreground line-through"
                            : undefined
                        }
                      >
                        {formatKina(r.amount)}
                      </TableCell>
                      <TableCell>{r.paymentMethod}</TableCell>
                      <TableCell>
                        {r.bizBank
                          ? `${r.bizBank} ${maskAccountNumber(r.bizNumber ?? "")}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {r.clientBank
                          ? `${r.clientBank} ${maskAccountNumber(r.clientNumber ?? "")}`
                          : "—"}
                      </TableCell>
                      <TableCell>{r.referenceNumber || "—"}</TableCell>
                      <TableCell>{r.notes || "—"}</TableCell>
                      <TableCell>
                        <DocLinks
                          docs={docRows.filter((x) => x.transactionId === r.id)}
                        />
                      </TableCell>
                      <TableCell>
                        {reversed ? (
                          <div className="space-y-1">
                            <Badge variant="outline">Reversed</Badge>
                            <p className="text-sm">
                              {formatDate(r.reversedAt!)} · {r.reversalReason}
                            </p>
                          </div>
                        ) : canReverse ? (
                          <ReversePaymentDialog
                            transactionId={r.id}
                            amount={r.amount}
                            dateLabel={formatDate(r.transactionDate)}
                            balanceAfter={outstandingBalance(
                              loan.totalDue,
                              sumAmounts(
                                liveRepayments
                                  .filter((x) => x.id !== r.id)
                                  .map((x) => x.amount),
                              ),
                            )}
                            reopens={loan.status === "Paid"}
                          />
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="text-sm text-muted-foreground">
              Reversed payments stay on the record but do not count toward the
              balance.
            </p>
          </>
        )}
      </section>
      <section id="documents" className="space-y-3">
        <h2 className="text-lg font-semibold">Documents</h2>
        <DocumentList docs={docRows} showLoan={false} />
        {loan.status !== "Cancelled" && (
          <DocumentUploadForm
            clientId={loan.clientId}
            loanId={loan.id}
            types={[
              "Loan Agreement",
              "Approval Evidence",
              "Repayment Receipt",
              "Bank Transfer Proof",
              "Other",
            ]}
            payments={txs
              .filter((t) => !t.reversedAt)
              .map((t) => ({
                id: t.id,
                kind: t.type,
                method: t.paymentMethod,
                label: `${t.type} · ${formatKina(t.amount)} · ${formatDate(t.transactionDate)}`,
              }))}
          />
        )}
      </section>

      <EmailSection loan={loan} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Audit History</h2>
        <ul className="divide-y rounded-lg border">
          {history.map((h) => (
            <li key={h.id} className="p-3 text-sm">
              <span className="font-medium">{auditLabel(h.action)}</span>
              <span className="text-muted-foreground">
                {" "}
                · {formatDateTime(h.createdAt)}
              </span>
              {h.reason && (
                <p className="mt-1 text-muted-foreground">Reason: {h.reason}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
