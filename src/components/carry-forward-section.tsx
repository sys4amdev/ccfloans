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
    <div className="grid grid-cols-3 gap-2 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 whitespace-pre-wrap wrap-break-word">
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
    <ul className="space-y-1 text-sm">
      {docs.map((d) => (
        <li key={d.id}>
          <a
            href={`/api/documents/${d.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {d.fileName}
          </a>
          <span className="text-muted-foreground">
            {" "}
            · {formatDateTime(d.uploadedAt)}
          </span>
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
      {loan.status === "RolledOver" && (
        <Card>
          <CardHeader>
            <CardTitle>Carried Forward</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p>
              This loan was carried forward
              {nextLoan && (
                <>
                  {" "}
                  to{" "}
                  <Link
                    href={`/en/loans/${nextLoan.id}`}
                    className="font-mono underline"
                  >
                    Loan {nextLoan.id.slice(0, 8)}
                  </Link>
                </>
              )}
              . Its original terms and payments are unchanged.
            </p>
            <div>
              <p className="mb-1 font-medium">Client approval evidence</p>
              <DocList docs={docs} />
            </div>
          </CardContent>
        </Card>
      )}

      {loan.previousLoanId && (
        <Card>
          <CardHeader>
            <CardTitle>Carry-Forward Agreement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl>
              <Row label="Carried from">
                <Link
                  href={`/en/loans/${loan.previousLoanId}`}
                  className="font-mono underline"
                >
                  Loan {loan.previousLoanId.slice(0, 8)}
                </Link>
              </Row>
              <Row label="Agreed by">{loan.approvalMethod ?? "—"}</Row>
              <Row label="Agreed on">
                {loan.carryForwardAt
                  ? formatDateTime(loan.carryForwardAt)
                  : "—"}
              </Row>
              <Row label="Agreed rate">
                {loan.carryForwardRate ? `${loan.carryForwardRate}%` : "—"}
              </Row>
              <Row label="Reason">{loan.carryForwardReason ?? "—"}</Row>
              <Row label="Evidence note">
                {loan.carryForwardAgreement ?? "—"}
              </Row>
            </dl>
            <div>
              <p className="mb-1 font-medium">Client approval evidence</p>
              <DocList docs={docs} />
            </div>
          </CardContent>
        </Card>
      )}

      {state?.kind === "pending" && (
        <Card>
          <CardHeader>
            <CardTitle>
              Carry-Forward Proposal (waiting for the client)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Proposed {formatDateTime(state.proposedAt)}. Nothing has been
              charged and no new loan exists yet.
            </p>
            <dl>
              <Row label="Carried balance">
                {formatKina(state.proposal.carriedAmount)}
              </Row>
              <Row label="Proposed rate">{state.proposal.interestRate}%</Row>
              <Row label="Interest">
                {formatKina(state.proposal.interestAmount)}
              </Row>
              <Row label="Proposed total">
                <strong>{formatKina(state.proposal.totalDue)}</strong>
              </Row>
              <Row label="New due date">
                {formatDate(state.proposal.dueAt)} (
                {state.proposal.durationDays} days)
              </Row>
              <Row label="Reason">{state.proposal.reason}</Row>
            </dl>

            <div className="space-y-3 rounded-lg border p-3">
              <p className="font-medium">Client Approval Evidence</p>
              <p className="text-sm text-muted-foreground">
                Add a photo of the signed agreement, a screenshot of their
                message, or a PDF.
              </p>
              <DocList docs={docs} />
              <EvidenceUpload loanId={loan.id} />
            </div>

            <div className="flex flex-wrap gap-2">
              <ConfirmCarryForwardDialog
                loanId={loan.id}
                proposal={state.proposal}
                attachedCount={docs.length}
              />
              <CancelProposalDialog
                loanId={loan.id}
                proposalId={state.proposal.proposalId}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {open &&
        state?.kind !== "pending" &&
        eligible?.ok &&
        balance !== null && (
          <Card>
            <CardHeader>
              <CardTitle>Carry Forward</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                This loan is due and has {formatKina(balance)} outstanding. If
                the client agrees, the balance can be carried into a new linked
                loan. This is never automatic and no extra interest is added
                unless you propose it and the client agrees.
              </p>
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
