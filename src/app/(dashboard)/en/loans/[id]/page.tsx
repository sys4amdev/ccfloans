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
import { EmailSection } from "@/components/email-section";
import Loading from "@/app/loading";

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-1 border-b py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4">
      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">
        {label}
      </dt>
      <dd className="min-w-0 wrap-break-word text-sm sm:text-base">
        {children}
      </dd>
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
    <Suspense fallback={<Loading />}>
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
    <div className="mx-auto w-full min-w-0 space-y-6 pb-8">
      {/* Loan heading and actions */}
      <section className="space-y-4">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="text-3xl sm:text-5xl text-orange-600 tracking-tight ">
              Loan {loan.id.slice(0, 8)}
            </h1>
            <StatusBadge
              status={displayStatus(loan.status, loan.dueAt, today)}
            />
          </div>

          <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:flex sm:flex-wrap">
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
      </section>

      {/* Loan terms and approval */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl sm:text-2xl font-light">
              Loan Terms
            </CardTitle>
          </CardHeader>

          <CardContent className="min-w-0">
            <dl>
              <Detail label="Loan ID">
                <span className="break-all font-mono text-xs sm:text-sm">
                  {loan.id}
                </span>
              </Detail>

              <Detail label="Client">
                {client ? (
                  <Link
                    href={`/en/clients/${client.id}`}
                    className="font-medium underline underline-offset-4"
                  >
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
                    className="font-mono underline underline-offset-4"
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

        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl sm:text-2xl font-light">
              Approval
            </CardTitle>
          </CardHeader>

          <CardContent className="min-w-0">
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
              <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                {loan.status === "Cancelled"
                  ? "This loan was cancelled before approval."
                  : "Not approved yet."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Carry forward */}
      <div className="min-w-0">
        <CarryForwardSection loan={loan} balance={balance} today={today} />
      </div>

      {/* Payout records */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="heading-h2">Payout Records</h2>
          <p className="text-sm text-muted-foreground">
            Money paid out for this loan.
          </p>
        </div>

        {disbursements.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No money has been paid out for this loan yet.
          </p>
        ) : (
          <>
            {/* Mobile payout cards */}
            <div className="grid min-w-0 gap-3 md:hidden">
              {disbursements.map((d) => (
                <Card key={d.id} className="min-w-0 overflow-hidden">
                  <CardContent className="space-y-4 p-4">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          Payout date
                        </p>
                        <p className="text-sm font-medium">
                          {formatDate(d.transactionDate)}
                        </p>
                      </div>

                      <p className="shrink-0 text-lg font-bold tabular-nums">
                        {formatKina(d.amount)}
                      </p>
                    </div>

                    <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-4 border-t pt-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Method</p>
                        <p className="wrap-break-word text-sm">
                          {d.paymentMethod}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          Reference
                        </p>
                        <p className="break-all text-sm">
                          {d.referenceNumber || "—"}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          Paid from
                        </p>
                        <p className="wrap-break-word text-sm">
                          {d.bizBank
                            ? `${d.bizBank} ${maskAccountNumber(d.bizNumber ?? "")}`
                            : "—"}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Paid to</p>
                        <p className="wrap-break-word text-sm">
                          {d.clientBank
                            ? `${d.clientBank} ${maskAccountNumber(d.clientNumber ?? "")}`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="border-t pt-3">
                      <p className="mb-2 text-xs text-muted-foreground">
                        Proof
                      </p>
                      <DocLinks
                        docs={docRows.filter((x) => x.transactionId === d.id)}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Desktop payout table */}
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <div className="overflow-x-auto">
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
                            docs={docRows.filter(
                              (x) => x.transactionId === d.id,
                            )}
                          />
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

      {/* Repayment history */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-light">Repayment History</h2>
          <p className="text-sm text-muted-foreground">
            Payments received and their correction history.
          </p>
        </div>

        {repayments.length === 0 ? (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <>
            {/* Mobile repayment cards */}
            <div className="grid min-w-0 gap-3 md:hidden">
              {repayments.map((r) => {
                const reversed = r.reversedAt !== null;

                return (
                  <Card key={r.id} className="min-w-0 overflow-hidden">
                    <CardContent className="space-y-4 p-4">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">
                            Payment date
                          </p>
                          <p className="text-sm font-medium">
                            {formatDate(r.transactionDate)}
                          </p>
                        </div>

                        <div className="min-w-0 text-right">
                          <p
                            className={`text-lg font-bold tabular-nums ${
                              reversed
                                ? "text-muted-foreground line-through"
                                : ""
                            }`}
                          >
                            {formatKina(r.amount)}
                          </p>

                          {reversed && (
                            <Badge variant="outline">Reversed</Badge>
                          )}
                        </div>
                      </div>

                      <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-4 border-t pt-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">
                            Method
                          </p>
                          <p className="wrap-break-word text-sm">
                            {r.paymentMethod}
                          </p>
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">
                            Reference
                          </p>
                          <p className="break-all text-sm">
                            {r.referenceNumber || "—"}
                          </p>
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">
                            Received into
                          </p>
                          <p className="wrap-break-word text-sm">
                            {r.bizBank
                              ? `${r.bizBank} ${maskAccountNumber(r.bizNumber ?? "")}`
                              : "—"}
                          </p>
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">
                            Paid from
                          </p>
                          <p className="wrap-break-word text-sm">
                            {r.clientBank
                              ? `${r.clientBank} ${maskAccountNumber(r.clientNumber ?? "")}`
                              : "—"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 border-t pt-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Notes</p>
                          <p className="whitespace-pre-wrap wrap-break-word text-sm">
                            {r.notes || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="mb-2 text-xs text-muted-foreground">
                            Receipt
                          </p>
                          <DocLinks
                            docs={docRows.filter(
                              (x) => x.transactionId === r.id,
                            )}
                          />
                        </div>

                        <div className="space-y-2 border-t pt-3">
                          <p className="text-xs text-muted-foreground">
                            Correction
                          </p>

                          {reversed ? (
                            <div className="space-y-1">
                              <Badge variant="outline">Reversed</Badge>
                              <p className="wrap-break-word text-sm text-muted-foreground">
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
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Desktop repayment table */}
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <div className="overflow-x-auto">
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
                              docs={docRows.filter(
                                (x) => x.transactionId === r.id,
                              )}
                            />
                          </TableCell>

                          <TableCell>
                            {reversed ? (
                              <div className="space-y-1">
                                <Badge variant="outline">Reversed</Badge>
                                <p className="text-sm">
                                  {formatDate(r.reversedAt!)} ·{" "}
                                  {r.reversalReason}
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
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Reversed payments stay on the record but do not count toward the
              balance.
            </p>
          </>
        )}
      </section>

      {/* Documents */}
      <section id="documents" className="min-w-0 space-y-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-light">Documents</h2>
          <p className="text-sm text-muted-foreground">
            Loan agreements, approval evidence and payment records.
          </p>
        </div>

        <div className="min-w-0">
          <DocumentList docs={docRows} showLoan={false} />
        </div>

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

      {/* Email */}
      <div className="min-w-0">
        <EmailSection loan={loan} />
      </div>

      {/* Audit history */}
      <section className="min-w-0 space-y-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-light">Audit History</h2>
          <p className="text-sm text-muted-foreground">
            Recorded activity and changes for this loan.
          </p>
        </div>

        <ul className="divide-y overflow-hidden rounded-xl border">
          {history.map((h) => (
            <li key={h.id} className="min-w-0 wrap-break-word p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
                <span className="font-medium">{auditLabel(h.action)}</span>

                <span className="text-xs text-muted-foreground">
                  · {formatDateTime(h.createdAt)}
                </span>
              </div>

              {h.reason && (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm text-muted-foreground">
                  Reason: {h.reason}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
