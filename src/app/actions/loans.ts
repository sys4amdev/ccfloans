// src/app/actions/loans.ts

"use server";

import { and, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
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
  addDays,
  approvalTimestamp,
  calculateLoan,
  canTransition,
  pngDateOf,
  TERMS_VERSION,
  todayPng,
} from "@/lib/calculations";
import { formatDate } from "@/lib/utils";
import {
  approveSchema,
  cancelSchema,
  disbursementSchema,
  loanSchema,
} from "@/lib/validations";

export type LoanActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

const BAD_FORM: LoanActionResult = {
  ok: false,
  error: "Please check the form and try again.",
};

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

function refresh(loanId: string, clientId?: string) {
  revalidatePath("/en/loans");
  revalidatePath(`/en/loans/${loanId}`);
  revalidatePath("/en");
  if (clientId) revalidatePath(`/en/clients/${clientId}`);
}

export async function createLoan(input: unknown): Promise<LoanActionResult> {
  const adminId = await requireAdmin();

  const parsed = loanSchema.safeParse(input);
  if (!parsed.success) return BAD_FORM;
  const v = parsed.data;

  const [client] = await db
    .select({ id: clients.id, archivedAt: clients.archivedAt })
    .from(clients)
    .where(eq(clients.id, v.clientId));
  if (!client) return { ok: false, error: "Client not found." };
  if (client.archivedAt)
    return { ok: false, error: "This client is archived." };

  // Authoritative calculation: always done here, never trusted from the browser
  const calc = calculateLoan(v.principalAmount, v.interestRate);
  const durationDays = Number(v.durationDays);
  const dueAt = addDays(v.issuedAt, durationDays);

  // The same Draft created in the last 2 minutes is a double submit
  const [dup] = await db
    .select({ id: loans.id })
    .from(loans)
    .where(
      and(
        eq(loans.clientId, v.clientId),
        eq(loans.principalAmount, calc.principal),
        eq(loans.interestRate, calc.interestRate),
        eq(loans.durationDays, durationDays),
        eq(loans.issuedAt, v.issuedAt),
        eq(loans.status, "Draft"),
        gte(loans.createdAt, new Date(Date.now() - 2 * 60 * 1000)),
      ),
    )
    .limit(1);
  if (dup) return { ok: true, id: dup.id };

  try {
    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(loans)
        .values({
          clientId: v.clientId,
          cycleNumber: 1,
          principalAmount: calc.principal,
          interestRate: calc.interestRate,
          interestAmount: calc.interestAmount,
          totalDue: calc.totalDue,
          issuedAt: v.issuedAt,
          dueAt,
          durationDays,
          status: "Draft",
        })
        .returning({ id: loans.id });
      await tx.insert(auditLogs).values({
        entityType: "loan",
        entityId: created.id,
        action: "loan.created",
        newValues: {
          clientId: v.clientId,
          principalAmount: calc.principal,
          interestRate: calc.interestRate,
          interestAmount: calc.interestAmount,
          totalDue: calc.totalDue,
          issuedAt: v.issuedAt,
          dueAt,
          durationDays,
          status: "Draft",
        },
        performedBy: adminId,
      });
      return created.id;
    });
    refresh(id, v.clientId);
    return { ok: true, id };
  } catch {
    console.error("createLoan failed");
    return { ok: false, error: "Could not save the loan. Please try again." };
  }
}

export async function approveLoan(
  loanId: unknown,
  input: unknown,
): Promise<LoanActionResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = approveSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;
  const v = parsed.data;

  const today = todayPng();
  if (v.approvedOn > today) {
    return { ok: false, error: "The approval date cannot be in the future." };
  }

  try {
    const result = await db.transaction(
      async (tx): Promise<LoanActionResult> => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return { ok: false, error: "Loan not found." };
        if (!canTransition(loan.status, "Approved")) {
          return {
            ok: false,
            error: `A ${loan.status} loan cannot be approved.`,
          };
        }

        const [client] = await tx
          .select({ archivedAt: clients.archivedAt })
          .from(clients)
          .where(eq(clients.id, loan.clientId));
        if (client?.archivedAt)
          return { ok: false, error: "This client is archived." };

        // Re-check the stored figures before they become final
        const check = calculateLoan(loan.principalAmount, loan.interestRate);
        if (
          check.interestAmount !== loan.interestAmount ||
          check.totalDue !== loan.totalDue
        ) {
          return {
            ok: false,
            error:
              "The stored figures do not match the calculation. Do not approve this loan; cancel it and create a new one.",
          };
        }

        await tx
          .update(loans)
          .set({
            status: "Approved",
            approvalMethod: v.approvalMethod,
            approvalConfirmed: true,
            approvedAt: approvalTimestamp(v.approvedOn, today),
            approvedBy: adminId,
            termsVersion: TERMS_VERSION,
          })
          .where(eq(loans.id, loan.id));
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "loan.approved",
          oldValues: { status: loan.status },
          newValues: {
            status: "Approved",
            approvalMethod: v.approvalMethod,
            termsVersion: TERMS_VERSION,
            approvedOn: v.approvedOn,
            enteredOn: today,
            backdated: v.approvedOn < today,
          },
          reason: v.note || null,
          performedBy: adminId,
        });
        refresh(loan.id, loan.clientId);
        return { ok: true, id: loan.id };
      },
    );
    return result;
  } catch {
    console.error("approveLoan failed");
    return {
      ok: false,
      error: "Could not approve the loan. Please try again.",
    };
  }
}

export async function recordDisbursement(
  loanId: unknown,
  input: unknown,
): Promise<LoanActionResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = disbursementSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;
  const v = parsed.data;

  if (v.transactionDate > todayPng()) {
    return { ok: false, error: "The date cannot be in the future." };
  }

  const isBank = v.paymentMethod === "Bank Transfer";
  const businessId = isBank ? v.businessBankAccountId : "";
  const clientAcctId =
    isBank && v.clientAccountId !== "" && v.clientAccountId !== "none"
      ? v.clientAccountId
      : "";

  try {
    const result = await db.transaction(
      async (tx): Promise<LoanActionResult> => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return { ok: false, error: "Loan not found." };
        if (loan.status !== "Approved" || !loan.approvalConfirmed) {
          return {
            ok: false,
            error: "Only an approved loan can be disbursed.",
          };
        }
        if (!canTransition(loan.status, "Active")) {
          return { ok: false, error: "This loan cannot be activated." };
        }

        if (loan.approvedAt && v.transactionDate < pngDateOf(loan.approvedAt)) {
          return {
            ok: false,
            error: `The payout date cannot be before the loan was approved (${formatDate(pngDateOf(loan.approvedAt))}).`,
          };
        }

        const [existing] = await tx
          .select({ id: transactions.id })
          .from(transactions)
          .where(
            and(
              eq(transactions.loanId, loan.id),
              eq(transactions.type, "Disbursement"),
            ),
          )
          .limit(1);
        if (existing) {
          return {
            ok: false,
            error: "A disbursement is already recorded for this loan.",
          };
        }

        if (isBank) {
          const [biz] = await tx
            .select({
              id: businessBankAccounts.id,
              isActive: businessBankAccounts.isActive,
            })
            .from(businessBankAccounts)
            .where(eq(businessBankAccounts.id, businessId));
          if (!biz || !biz.isActive) {
            return {
              ok: false,
              error: "Select an active CCFLoans bank account.",
            };
          }
          if (clientAcctId) {
            const [acct] = await tx
              .select({
                id: clientAccounts.id,
                clientId: clientAccounts.clientId,
              })
              .from(clientAccounts)
              .where(eq(clientAccounts.id, clientAcctId));
            if (!acct || acct.clientId !== loan.clientId) {
              return {
                ok: false,
                error: "That bank account does not belong to this client.",
              };
            }
          }
        }

        const [txn] = await tx
          .insert(transactions)
          .values({
            loanId: loan.id,
            type: "Disbursement",
            amount: loan.principalAmount, // always the agreed principal
            paymentMethod: v.paymentMethod,
            businessBankAccountId: businessId || null,
            clientAccountId: clientAcctId || null,
            referenceNumber: v.referenceNumber || null,
            transactionDate: v.transactionDate,
            notes: v.notes || null,
            recordedBy: adminId,
          })
          .returning({ id: transactions.id });

        await tx
          .update(loans)
          .set({ status: "Active" })
          .where(eq(loans.id, loan.id));
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "loan.disbursed",
          oldValues: { status: loan.status },
          newValues: {
            status: "Active",
            transactionId: txn.id,
            amount: loan.principalAmount,
            paymentMethod: v.paymentMethod,
            transactionDate: v.transactionDate,
          },
          reason: v.notes || null,
          performedBy: adminId,
        });
        refresh(loan.id, loan.clientId);
        return { ok: true, id: loan.id };
      },
    );
    return result;
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        ok: false,
        error: "A disbursement is already recorded for this loan.",
      };
    }
    console.error("recordDisbursement failed");
    return {
      ok: false,
      error: "Could not record the disbursement. Please try again.",
    };
  }
}

export async function cancelLoan(
  loanId: unknown,
  input: unknown,
): Promise<LoanActionResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = cancelSchema.safeParse(input);
  if (!id.success || !parsed.success) return BAD_FORM;

  try {
    const result = await db.transaction(
      async (tx): Promise<LoanActionResult> => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, id.data))
          .for("update");
        if (!loan) return { ok: false, error: "Loan not found." };
        if (!canTransition(loan.status, "Cancelled")) {
          return {
            ok: false,
            error: `A ${loan.status} loan cannot be cancelled. Money may already have been paid out.`,
          };
        }
        await tx
          .update(loans)
          .set({ status: "Cancelled" })
          .where(eq(loans.id, loan.id));
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "loan.cancelled",
          oldValues: { status: loan.status },
          newValues: { status: "Cancelled" },
          reason: parsed.data.reason,
          performedBy: adminId,
        });
        refresh(loan.id, loan.clientId);
        return { ok: true, id: loan.id };
      },
    );
    return result;
  } catch {
    console.error("cancelLoan failed");
    return { ok: false, error: "Could not cancel the loan. Please try again." };
  }
}
