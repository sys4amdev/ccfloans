// src/app/actions/repayments.ts

"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  auditLogs,
  businessBankAccounts,
  clientAccounts,
  loans,
  transactions,
} from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  allocateRepayment,
  canTransition,
  outstandingBalance,
  reversalCheck,
  sumAmounts,
  todayPng,
  toMoney,
} from "@/lib/calculations";
import { notReversed } from "@/lib/transactions";
import { repaymentSchema, reverseRepaymentSchema } from "@/lib/validations";
import { formatDate, formatKina } from "@/lib/utils";

export type RepaymentResult =
  | { ok: true; id: string; paid: boolean }
  | { ok: false; error: string };

type TxResult =
  | { ok: true; id: string; clientId: string; paid: boolean }
  | { ok: false; error: string };

const fail = (error: string) => ({ ok: false, error }) as const;

export async function recordRepayment(
  loanId: unknown,
  input: unknown,
): Promise<RepaymentResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(loanId);
  const parsed = repaymentSchema.safeParse(input);
  if (!id.success || !parsed.success) {
    return fail("Please check the form and try again.");
  }
  const v = parsed.data;

  if (v.transactionDate > todayPng()) {
    return fail("The date cannot be in the future.");
  }

  const isBank = v.paymentMethod === "Bank Transfer";
  const businessId = isBank ? v.businessBankAccountId : "";
  const clientAcctId =
    isBank && v.clientAccountId !== "" && v.clientAccountId !== "none"
      ? v.clientAccountId
      : "";
  const amount = toMoney(v.amount);

  try {
    const result = await db.transaction(async (tx): Promise<TxResult> => {
      // Lock the loan row: payments on one loan are handled one at a time,
      // so the balance and duplicate checks below cannot race.
      const [loan] = await tx
        .select()
        .from(loans)
        .where(eq(loans.id, id.data))
        .for("update");
      if (!loan) return fail("Loan not found.");
      if (loan.status === "Paid")
        return fail("This loan is already fully paid.");
      if (loan.status !== "Active" && loan.status !== "Overdue") {
        return fail("Payments can only be recorded on active loans.");
      }

      const rows = await tx
        .select({
          type: transactions.type,
          amount: transactions.amount,
          paymentMethod: transactions.paymentMethod,
          referenceNumber: transactions.referenceNumber,
          transactionDate: transactions.transactionDate,
          createdAt: transactions.createdAt,
          reversedAt: transactions.reversedAt,
        })
        .from(transactions)
        .where(eq(transactions.loanId, loan.id));

      // A carried-forward cycle has no disbursement: it starts on its issue date
      const disbursement = rows.find((r) => r.type === "Disbursement");
      if (!disbursement && loan.previousLoanId === null) {
        return fail("No disbursement is recorded for this loan.");
      }
      const earliest = disbursement?.transactionDate ?? loan.issuedAt;
      if (v.transactionDate < earliest) {
        return fail(
          `The payment date cannot be before the loan ${disbursement ? "was paid out" : "started"} (${formatDate(earliest)}).`,
        );
      }

      // Reversed payments are ignored: they do not count and cannot block a corrected re-entry
      const repayments = rows.filter(
        (r) => r.type === "Repayment" && r.reversedAt === null,
      );

      // Duplicate: the same payment recorded in the last 2 minutes
      const since = Date.now() - 2 * 60 * 1000;
      if (
        repayments.some(
          (r) =>
            r.amount === amount &&
            r.paymentMethod === v.paymentMethod &&
            r.transactionDate === v.transactionDate &&
            r.createdAt.getTime() >= since,
        )
      ) {
        return fail(
          "An identical payment was just recorded. Check the repayment history before trying again.",
        );
      }
      // Duplicate: the same reference number on this loan
      if (
        v.referenceNumber &&
        repayments.some(
          (r) =>
            r.referenceNumber?.toLowerCase() ===
            v.referenceNumber.toLowerCase(),
        )
      ) {
        return fail(
          "A payment with this reference number is already recorded on this loan.",
        );
      }

      // Allocation and overpayment check (Decimal.js, server-side)
      const alloc = allocateRepayment(
        loan.totalDue,
        sumAmounts(repayments.map((r) => r.amount)),
        amount,
      );
      if (!alloc.ok) {
        return fail(
          alloc.reason === "overpayment"
            ? `This is more than the outstanding balance of ${formatKina(alloc.balanceBefore)}. Enter ${formatKina(alloc.balanceBefore)} or less.`
            : "Enter a valid amount.",
        );
      }

      if (isBank) {
        const [biz] = await tx
          .select({
            id: businessBankAccounts.id,
            isActive: businessBankAccounts.isActive,
          })
          .from(businessBankAccounts)
          .where(eq(businessBankAccounts.id, businessId));
        if (!biz || !biz.isActive)
          return fail("Select an active CCFLoans bank account.");

        if (clientAcctId) {
          const [acct] = await tx
            .select({ clientId: clientAccounts.clientId })
            .from(clientAccounts)
            .where(eq(clientAccounts.id, clientAcctId));
          if (!acct || acct.clientId !== loan.clientId) {
            return fail("That bank account does not belong to this client.");
          }
        }
      }

      const [txn] = await tx
        .insert(transactions)
        .values({
          loanId: loan.id,
          type: "Repayment",
          amount,
          paymentMethod: v.paymentMethod,
          businessBankAccountId: businessId || null,
          clientAccountId: clientAcctId || null,
          referenceNumber: v.referenceNumber || null,
          transactionDate: v.transactionDate,
          notes: v.notes || null,
          recordedBy: adminId,
        })
        .returning({ id: transactions.id });

      await tx.insert(auditLogs).values({
        entityType: "loan",
        entityId: loan.id,
        action: "loan.repayment_recorded",
        newValues: {
          transactionId: txn.id,
          amount,
          paymentMethod: v.paymentMethod,
          transactionDate: v.transactionDate,
          balanceBefore: alloc.balanceBefore,
          balanceAfter: alloc.balanceAfter,
        },
        reason: v.notes || null,
        performedBy: adminId,
      });

      let paid = false;
      if (alloc.fullyPaid && canTransition(loan.status, "Paid")) {
        await tx
          .update(loans)
          .set({ status: "Paid", completedAt: new Date() })
          .where(eq(loans.id, loan.id));
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "loan.paid",
          oldValues: { status: loan.status },
          newValues: { status: "Paid", finalTransactionId: txn.id },
          performedBy: adminId,
        });
        paid = true;
      }

      return { ok: true, id: loan.id, clientId: loan.clientId, paid };
    });

    if (!result.ok) return result;

    // Refresh after the database transaction has committed
    revalidatePath("/en/repayments");
    revalidatePath("/en/loans");
    revalidatePath(`/en/loans/${result.id}`);
    revalidatePath(`/en/clients/${result.clientId}`);
    revalidatePath("/en");
    return { ok: true, id: result.id, paid: result.paid };
  } catch {
    console.error("recordRepayment failed");
    return fail("Could not record the payment. Please try again.");
  }
}

// phase 11b
export type ReverseResult =
  | { ok: true; reopened: boolean }
  | { ok: false; error: string };

type ReverseTx =
  | { ok: true; loanId: string; clientId: string; reopened: boolean }
  | { ok: false; error: string };

/**
 * Reverses a recorded repayment. The row is kept, marked with who, when and why,
 * and no longer counts. A Paid loan goes back to Active. Nothing is ever deleted or edited.
 */
export async function reverseRepayment(
  transactionId: unknown,
  input: unknown,
): Promise<ReverseResult> {
  const adminId = await requireAdmin();

  const id = z.uuid().safeParse(transactionId);
  const parsed = reverseRepaymentSchema.safeParse(input);
  if (!id.success || !parsed.success)
    return fail("Please check the form and try again.");

  try {
    const result = await db.transaction(async (tx): Promise<ReverseTx> => {
      const [found] = await tx
        .select({ loanId: transactions.loanId })
        .from(transactions)
        .where(eq(transactions.id, id.data));
      if (!found) return fail("Payment not found.");

      // Lock the loan, so this cannot overlap with a new payment or a carry-forward
      const [loan] = await tx
        .select()
        .from(loans)
        .where(eq(loans.id, found.loanId))
        .for("update");
      if (!loan) return fail("Loan not found.");

      const [txn] = await tx
        .select()
        .from(transactions)
        .where(eq(transactions.id, id.data));
      if (!txn) return fail("Payment not found.");

      const check = reversalCheck({
        loanStatus: loan.status,
        txType: txn.type,
        alreadyReversed: txn.reversedAt !== null,
      });
      if (!check.ok) return fail(check.reason);

      const live = await tx
        .select({ id: transactions.id, amount: transactions.amount })
        .from(transactions)
        .where(
          and(
            eq(transactions.loanId, loan.id),
            eq(transactions.type, "Repayment"),
            notReversed,
          ),
        );
      const balanceBefore = outstandingBalance(
        loan.totalDue,
        sumAmounts(live.map((r) => r.amount)),
      );
      const balanceAfter = outstandingBalance(
        loan.totalDue,
        sumAmounts(live.filter((r) => r.id !== txn.id).map((r) => r.amount)),
      );

      const [updated] = await tx
        .update(transactions)
        .set({
          reversedAt: new Date(),
          reversedBy: adminId,
          reversalReason: parsed.data.reason,
        })
        .where(and(eq(transactions.id, txn.id), notReversed))
        .returning({ id: transactions.id });
      if (!updated) return fail("This payment has already been reversed.");

      const reopened = loan.status === "Paid";

      await tx.insert(auditLogs).values({
        entityType: "loan",
        entityId: loan.id,
        action: "loan.repayment_reversed",
        newValues: {
          transactionId: txn.id,
          amount: txn.amount,
          paymentMethod: txn.paymentMethod,
          transactionDate: txn.transactionDate,
          referenceNumber: txn.referenceNumber,
          balanceBefore,
          balanceAfter,
        },
        reason: parsed.data.reason,
        performedBy: adminId,
      });

      if (reopened) {
        await tx
          .update(loans)
          .set({ status: "Active", completedAt: null })
          .where(eq(loans.id, loan.id));
        await tx.insert(auditLogs).values({
          entityType: "loan",
          entityId: loan.id,
          action: "loan.reopened",
          oldValues: { status: "Paid" },
          newValues: { status: "Active", balance: balanceAfter },
          reason:
            "A payment was reversed, so the loan has an outstanding balance again.",
          performedBy: adminId,
        });
      }

      return { ok: true, loanId: loan.id, clientId: loan.clientId, reopened };
    });

    if (!result.ok) return result;

    revalidatePath("/en/repayments");
    revalidatePath("/en/loans");
    revalidatePath(`/en/loans/${result.loanId}`);
    revalidatePath(`/en/clients/${result.clientId}`);
    revalidatePath("/en");
    revalidatePath("/en/reports");
    return { ok: true, reopened: result.reopened };
  } catch {
    console.error("reverseRepayment failed");
    return fail("Could not reverse the payment. Please try again.");
  }
}
