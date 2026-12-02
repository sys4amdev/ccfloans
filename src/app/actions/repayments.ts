// src/app/actions/repayments.ts

"use server";

import { eq } from "drizzle-orm";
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
  sumAmounts,
  todayPng,
  toMoney,
} from "@/lib/calculations";
import { repaymentSchema } from "@/lib/validations";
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

      const repayments = rows.filter((r) => r.type === "Repayment");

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
    revalidatePath("/repayments");
    revalidatePath("/loans");
    revalidatePath(`/loans/${result.id}`);
    revalidatePath(`/clients/${result.clientId}`);
    revalidatePath("/dashboard");
    return { ok: true, id: result.id, paid: result.paid };
  } catch {
    console.error("recordRepayment failed");
    return fail("Could not record the payment. Please try again.");
  }
}
