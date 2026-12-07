// src/components/carry-forward-section.tsx

import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents, loans } from "@/lib/db/schema";
import { carryForwardEligibility } from "@/lib/calculations";
import { getCarryForwardState } from "@/lib/carry-forward";
import { formatDate, formatDateTime, formatKina } from "@/lib/utils";
import {
  CancelProposalDialog,
  ConfirmCarryForwardDialog,
  EvidenceUpload,
  ProposeCarryForwardDialog,
} from "@/components/carry-forward-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowLeftRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck,
  FileText,
  Info,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "./ui/badge";

type Loan = typeof loans.$inferSelect;
type Doc = { id: string; fileName: string; uploadedAt: Date };

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:items-start sm:gap-3">
      <dt className="text-xs font-medium text-muted-foreground sm:col-span-1 sm:pt-0.5 sm:text-sm">
        {label}
      </dt>

      <dd className="min-w-0 whitespace-pre-wrap wrap-break-word text-sm font-medium sm:col-span-2">
        {children}
      </dd>
    </div>
  );
}

function DocList({ docs }: { docs: Doc[] }) {
  if (docs.length === 0) {
    return <p className="text-sm text-muted-foreground">No files attached.</p>;
  }
  return (
    <ul className="space-y-2">
      {docs.map((d) => (
        <li key={d.id}>
          <a
            href={`/api/documents/${d.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-muted/50 active:bg-muted"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="size-5" aria-hidden />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-sm font-medium group-hover:text-primary">
                {d.fileName}
              </p>
              <p className="text-xs text-muted-foreground">
                Uploaded {formatDateTime(d.uploadedAt)}
              </p>
            </div>

            <ExternalLink
              className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              aria-hidden
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

export async function CarryForwardSection({
  loan,
  balance,
  today,
}: {
  loan: Loan;
  balance: string | null;
  today: string;
}) {
  const open = loan.status === "Active" || loan.status === "Overdue";
  const state = open ? await getCarryForwardState(loan.id) : null;

  const loanIds = [loan.id, loan.previousLoanId].filter(
    (x): x is string => !!x,
  );
  const docs: Doc[] = await db
    .select({
      id: documents.id,
      fileName: documents.fileName,
      uploadedAt: documents.uploadedAt,
    })
    .from(documents)
    .where(
      and(
        inArray(documents.loanId, loanIds),
        eq(documents.documentType, "Carry-forward Agreement"),
      ),
    )
    .orderBy(desc(documents.uploadedAt));

  const [nextLoan] =
    loan.status === "RolledOver"
      ? await db
          .select({ id: loans.id, issuedAt: loans.issuedAt })
          .from(loans)
          .where(eq(loans.previousLoanId, loan.id))
          .limit(1)
      : [];

  const eligible =
    open && balance !== null
      ? carryForwardEligibility(loan.status, loan.dueAt, balance, today)
      : null;

  return (
    <>
      {/* ORIGINAL LOAN: CARRIED FORWARD */}
      {loan.status === "RolledOver" && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-muted/30 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                <CheckCircle2 className="size-5" />
              </div>
              <div className="min-w-0">
                <CardTitle className="text-base">Carried Forward</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Previous loan cycle
                </p>
              </div>
              <Badge className="ml-auto shrink-0" variant="secondary">
                Rolled Over
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-4 sm:p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              This loan has been carried forward
              {nextLoan && (
                <>
                  {" "}
                  to{" "}
                  <Link
                    href={`/en/loans/${nextLoan.id}`}
                    className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
                  >
                    Loan {nextLoan.id.slice(0, 8)}
                    <ExternalLink className="size-3" />
                  </Link>
                </>
              )}
              . Its original terms and payments remain unchanged.
            </p>

            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <FileCheck className="size-4 text-muted-foreground" />
                <p className="text-sm font-semibold">
                  Client approval evidence
                </p>
              </div>
              <DocList docs={docs} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* NEW LOAN: CARRY-FORWARD AGREEMENT */}
      {loan.previousLoanId && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-muted/30 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                <ArrowLeftRight className="size-5" />
              </div>
              <div>
                <CardTitle className="text-base">
                  Carry-Forward Agreement
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Previous loan agreement details
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-4 sm:p-6">
            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="mb-1 text-xs text-muted-foreground">
                Carried from previous loan
              </p>
              <Link
                href={`/en/loans/${loan.previousLoanId}`}
                className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
              >
                <span className="font-mono">
                  Loan {loan.previousLoanId.slice(0, 8)}
                </span>
                <ExternalLink className="size-3" />
              </Link>
            </div>

            <dl className="divide-y">
              <Row label="Agreed by">{loan.approvalMethod ?? "—"}</Row>
              <Row label="Agreed on">
                {loan.carryForwardAt
                  ? formatDateTime(loan.carryForwardAt)
                  : "—"}
              </Row>
              <Row label="Agreed rate">
                {loan.carryForwardRate != null
                  ? `${loan.carryForwardRate}%`
                  : "—"}
              </Row>
              <Row label="Reason">{loan.carryForwardReason ?? "—"}</Row>
              <Row label="Evidence note">
                {loan.carryForwardAgreement ?? "—"}
              </Row>
            </dl>

            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <FileCheck className="size-4 text-muted-foreground" />
                <p className="text-sm font-semibold">
                  Client approval evidence
                </p>
              </div>
              <DocList docs={docs} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* PENDING PROPOSAL */}
      {state?.kind === "pending" && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-amber-500/5 px-4 py-4 sm:px-6">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
                <Clock className="size-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base leading-snug">
                  Carry-Forward Proposal
                </CardTitle>
                <Badge
                  variant="outline"
                  className="border-amber-500/40 text-amber-600"
                >
                  Awaiting Client
                </Badge>
                <p className="text-xs text-muted-foreground">
                  Proposed {formatDateTime(state.proposedAt)}
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 p-4 sm:p-6">
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <Info className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Nothing has been charged and no new loan exists yet. This
                proposal is pending the client&apos;s agreement.
              </p>
            </div>

            {/* Proposal financial summary */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Proposed loan breakdown</h3>

              <div className="overflow-hidden rounded-xl border">
                <dl className="divide-y text-sm">
                  <div className="flex justify-between gap-3 px-3 py-3 sm:px-4">
                    <dt className="text-muted-foreground">Carried balance</dt>
                    <dd className="font-medium tabular-nums">
                      {formatKina(state.proposal.carriedAmount)}
                    </dd>
                  </div>

                  <div className="flex justify-between gap-3 px-3 py-3 sm:px-4">
                    <dt className="text-muted-foreground">
                      Proposed interest rate
                    </dt>
                    <dd className="font-medium">
                      {state.proposal.interestRate}%
                    </dd>
                  </div>

                  <div className="flex justify-between gap-3 px-3 py-3 sm:px-4">
                    <dt className="text-muted-foreground">Interest</dt>
                    <dd className="font-medium tabular-nums">
                      {formatKina(state.proposal.interestAmount)}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-primary/5 px-3 py-4 sm:px-4">
                    <dt className="font-semibold">Proposed total</dt>
                    <dd className="text-lg font-bold tabular-nums text-primary">
                      {formatKina(state.proposal.totalDue)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">New due date</p>
                  <p className="mt-1 text-sm font-semibold">
                    {formatDate(state.proposal.dueAt)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Duration</p>
                  <p className="mt-1 text-sm font-semibold">
                    {state.proposal.durationDays} days
                  </p>
                </div>
              </div>
            </section>

            {/* Proposal reason */}
            <div className="space-y-1">
              <p className="text-sm font-semibold">Reason for carry-forward</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {state.proposal.reason}
              </p>
            </div>

            {/* Evidence section */}
            <section className="space-y-4 rounded-xl border p-3 sm:p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileCheck className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">
                    Client approval evidence
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Attach a photo of the signed agreement, a screenshot of the
                  client&apos;s message, or a PDF document.
                </p>
              </div>

              <DocList docs={docs} />

              <EvidenceUpload loanId={loan.id} />
            </section>

            {/* Actions */}
            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <CancelProposalDialog
                loanId={loan.id}
                proposalId={state.proposal.proposalId}
              />

              <ConfirmCarryForwardDialog
                loanId={loan.id}
                proposal={state.proposal}
                attachedCount={docs.length}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* CREATE NEW PROPOSAL */}
      {open &&
        state?.kind !== "pending" &&
        eligible?.ok &&
        balance !== null && (
          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/30 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <ArrowRightLeft className="size-5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Carry Forward Loan
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Create a new linked loan proposal
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-4 sm:p-6">
              <p className="text-sm leading-relaxed text-muted-foreground">
                This loan is due and has an outstanding balance of{" "}
                <strong className="text-foreground">
                  {formatKina(balance)}
                </strong>
                . If the client agrees, this balance can be carried into a new
                linked loan.
              </p>

              <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Carry-forward is never automatic. Additional interest is only
                  applied when proposed and agreed to by the client.
                </p>
              </div>

              <ProposeCarryForwardDialog
                loanId={loan.id}
                balance={balance}
                minDate={loan.issuedAt}
                today={today}
              />
            </CardContent>
          </Card>
        )}
    </>
  );
}
