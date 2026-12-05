// src/app/actions/carry-forward.ts

"use server";

import { randomUUID } from "node:crypto";
import { and, count, desc, eq, like } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs, documents, loans, transactions } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { notReversed } from "@/lib/transactions";
import {
  addDays,
  calculateLoan,
  canTransition,
  carryForwardEligibility,
  outstandingBalance,
  sumAmounts,
  todayPng,
} from "@/lib/calculations";
import { stateFromEvent } from "@/lib/carry-forward";
import {
  cancelCfSchema,
  confirmCfSchema,
  proposeSchema,
} from "@/lib/validations";
import { formatDate, formatKina } from "@/lib/utils";

export type CarryForwardResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const fail = (error: string) => ({ ok: false, error }) as const;
const BAD_FORM = fail("Please check the form and try again.");

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

function refresh(loanId: string) {
  revalidatePath("/en/loans");
  revalidatePath(`/en/loans/${loanId}`);
  revalidatePath("/en/clients/[id]", "page");
  revalidatePath("/en/repayments");
  revalidatePath("/en");
}

async function readState(tx: Tx, loanId: string) {
  const [row] = await tx
    .select({
      action: auditLogs.action,
      newValues: auditLogs.newValues,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "loan"),
        eq(auditLogs.entityId, loanId),
        like(auditLogs.action, "carryforward.%"),
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(1);
  return stateFromEvent(row ?? null);
}

async function readBalance(tx: Tx, loan: { id: string; totalDue: string }) {
  const rows = await tx
    .select({ amount: transactions.amount })
    .from(transactions)
    .where(
      and(
        eq(transactions.loanId, loan.id),
        eq(transactions.type, "Repayment"),
        notReversed,
      ),
    );
  return outstandingBalance(
    loan.totalDue,
    sumAmounts(rows.map((r) => r.amount)),
  );
}

// ---------------------------------------------------------------
// 1. Propose. Saves the proposal only. Nothing is charged.
// ---------------------------------------------------------------
export async function proposeCarryForward(
  loanId: unknown,
  input: unknown,
): Promise<CarryForwardResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = proposeSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;
  const v = parsed.data;

  const today = todayPng();
  if (v.startDate > today)
    return fail("The start date cannot be in the future.");

  try {
    const result = await db.transaction(
      async (tx): Promise<CarryForwardResult> => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return fail("Loan not found.");
        if (v.startDate < loan.issuedAt) {
          return fail(
            `The start date cannot be before the loan was issued (${formatDate(loan.issuedAt)}).`,
          );
        }

        const balance = await readBalance(tx, loan);
        const eligible = carryForwardEligibility(
          loan.status,
          loan.dueAt,
          balance,
          today,
        );
        if (!eligible.ok) return fail(eligible.reason);

        const state = await readState(tx, loan.id);
        if (state.kind === "pending") {
          return fail(
            "A proposal is already waiting for the client's agreement. Cancel it first to make a new one.",
          );
        }

        const calc = calculateLoan(balance, v.interestRate);
        const durationDays = Number(v.durationDays);
        const dueAt = addDays(v.startDate, durationDays);
        const proposalId = randomUUID();

        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "carryforward.proposed",
          newValues: {
            proposalId,
            carriedAmount: calc.principal,
            interestRate: calc.interestRate,
            interestAmount: calc.interestAmount,
            totalDue: calc.totalDue,
            durationDays,
            startDate: v.startDate,
            dueAt,
            reason: v.reason,
          },
          reason: v.reason,
          performedBy: adminId,
        });
        return { ok: true, id: loan.id };
      },
    );
    if (result.ok) refresh(id.data);
    return result;
  } catch {
    console.error("proposeCarryForward failed");
    return fail("Could not save the proposal. Please try again.");
  }
}

// ---------------------------------------------------------------
// 2. Confirm. Creates the new linked cycle and rolls the original over.
//    No disbursement or repayment is created.
// ---------------------------------------------------------------
export async function confirmCarryForward(
  loanId: unknown,
  input: unknown,
): Promise<CarryForwardResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = confirmCfSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;
  const v = parsed.data;

  try {
    const result = await db.transaction(
      async (tx): Promise<CarryForwardResult> => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return fail("Loan not found.");
        if (loan.status === "RolledOver")
          return fail("This loan has already been carried forward.");
        if (!canTransition(loan.status, "RolledOver")) {
          return fail(`A ${loan.status} loan cannot be carried forward.`);
        }

        const state = await readState(tx, loan.id);
        if (
          state.kind !== "pending" ||
          state.proposal.proposalId !== v.proposalId
        ) {
          return fail("This proposal is no longer current. Refresh the page.");
        }
        const p = state.proposal;

        // The balance must still be what was proposed
        const balance = await readBalance(tx, loan);
        if (balance !== p.carriedAmount) {
          return fail(
            `The balance is now ${formatKina(balance)}, but the proposal was for ${formatKina(p.carriedAmount)}. Cancel this proposal and create a new one.`,
          );
        }
        // The saved figures must still match the calculation
        const check = calculateLoan(p.carriedAmount, p.interestRate);
        if (
          check.interestAmount !== p.interestAmount ||
          check.totalDue !== p.totalDue ||
          p.dueAt !== addDays(p.startDate, p.durationDays)
        ) {
          return fail(
            "The saved proposal does not match the calculation. Cancel it and create a new one.",
          );
        }

        const [evidence] = await tx
          .select({ n: count() })
          .from(documents)
          .where(
            and(
              eq(documents.loanId, loan.id),
              eq(documents.documentType, "Carry-forward Agreement"),
            ),
          );

        const now = new Date();
        const [created] = await tx
          .insert(loans)
          .values({
            clientId: loan.clientId,
            previousLoanId: loan.id,
            cycleNumber: loan.cycleNumber + 1,
            principalAmount: p.carriedAmount,
            interestRate: p.interestRate,
            interestAmount: p.interestAmount,
            totalDue: p.totalDue,
            issuedAt: p.startDate,
            dueAt: p.dueAt,
            durationDays: p.durationDays,
            status: "Active",
            approvalMethod: v.agreementMethod,
            approvalConfirmed: true,
            approvedAt: now,
            approvedBy: adminId,
            termsVersion: "carry-forward-v1",
            carryForwardAt: now,
            carryForwardRate: p.interestRate,
            carryForwardAgreement: v.evidenceNote,
            carryForwardReason: p.reason,
          })
          .returning({ id: loans.id });

        await tx
          .update(loans)
          .set({ status: "RolledOver" })
          .where(eq(loans.id, loan.id));

        await tx.insert(auditLogs).values([
          {
            entityType: "loan",
            entityId: loan.id,
            action: "carryforward.confirmed",
            oldValues: { status: loan.status },
            newValues: {
              status: "RolledOver",
              proposalId: p.proposalId,
              newLoanId: created.id,
              agreementMethod: v.agreementMethod,
              evidenceFiles: evidence.n,
            },
            reason: p.reason,
            performedBy: adminId,
          },
          {
            entityType: "loan",
            entityId: created.id,
            action: "loan.created_by_carry_forward",
            newValues: {
              previousLoanId: loan.id,
              cycleNumber: loan.cycleNumber + 1,
              principalAmount: p.carriedAmount,
              interestRate: p.interestRate,
              interestAmount: p.interestAmount,
              totalDue: p.totalDue,
              issuedAt: p.startDate,
              dueAt: p.dueAt,
              agreementMethod: v.agreementMethod,
            },
            reason: p.reason,
            performedBy: adminId,
          },
        ]);
        return { ok: true, id: created.id };
      },
    );
    if (result.ok) {
      refresh(id.data);
      refresh(result.id);
    }
    return result;
  } catch (e) {
    if (isUniqueViolation(e))
      return fail("This loan has already been carried forward.");
    console.error("confirmCarryForward failed");
    return fail("Could not confirm the carry-forward. Please try again.");
  }
}

// ---------------------------------------------------------------
// 3. Cancel a proposal. The original loan is not changed.
// ---------------------------------------------------------------
export async function cancelCarryForward(
  loanId: unknown,
  input: unknown,
): Promise<CarryForwardResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = cancelCfSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;

  try {
    const result = await db.transaction(
      async (tx): Promise<CarryForwardResult> => {
        const [loan] = await tx
          .select({ id: loans.id })
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return fail("Loan not found.");

        const state = await readState(tx, loan.id);
        if (
          state.kind !== "pending" ||
          state.proposal.proposalId !== parsed.data.proposalId
        ) {
          return fail("This proposal is no longer current. Refresh the page.");
        }
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "carryforward.cancelled",
          newValues: { proposalId: parsed.data.proposalId },
          reason: parsed.data.reason,
          performedBy: adminId,
        });
        return { ok: true, id: loan.id };
      },
    );
    if (result.ok) refresh(id.data);
    return result;
  } catch {
    console.error("cancelCarryForward failed");
    return fail("Could not cancel the proposal. Please try again.");
  }
}
