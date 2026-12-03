// src/lib/email-builder.ts

import "server-only";
import { asc, eq, and } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { clients, loans, transactions } from "@/lib/db/schema";
import { outstandingBalance, sumAmounts, todayPng } from "@/lib/calculations";
import { getCarryForwardState } from "@/lib/carry-forward";
import {
  availableEmailTypes,
  buildEmail,
  type BuiltEmail,
  type EmailContext,
  type EmailType,
} from "@/lib/email-templates";
import { notReversed } from "@/lib/transactions";

type Loan = typeof loans.$inferSelect;

const pngDate = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "Pacific/Port_Moresby" });

export async function getEmailFacts(loan: Loan) {
  const [client] = await db
    .select({
      id: clients.id,
      fullName: clients.fullName,
      email: clients.email,
    })
    .from(clients)
    .where(eq(clients.id, loan.clientId));

  const txs = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.loanId, loan.id), notReversed))
    .orderBy(asc(transactions.createdAt));
  const repayments = txs.filter((t) => t.type === "Repayment");
  const repaid = sumAmounts(repayments.map((r) => r.amount));
  const balance = outstandingBalance(loan.totalDue, repaid);

  const open = loan.status === "Active" || loan.status === "Overdue";
  const cf = open ? await getCarryForwardState(loan.id) : null;
  const proposal = cf?.kind === "pending" ? cf.proposal : null;

  const available = availableEmailTypes({
    status: loan.status,
    dueAt: loan.dueAt,
    approvalConfirmed: loan.approvalConfirmed,
    isCarryForwardCycle: loan.previousLoanId !== null,
    balance,
    repaymentCount: repayments.length,
    proposalPending: proposal !== null,
    today: todayPng(),
  });

  return { client, repayments, repaid, balance, proposal, available };
}

export type PreparedEmail =
  | {
      ok: true;
      email: BuiltEmail;
      recipient: string;
      clientId: string;
      clientName: string;
      transactionId: string | null;
    }
  | { ok: false; error: string };

const fail = (error: string) => ({ ok: false, error }) as const;

export async function prepareEmail(
  loanId: string,
  type: EmailType,
  transactionId: string,
): Promise<PreparedEmail> {
  const [loan] = await db.select().from(loans).where(eq(loans.id, loanId));
  if (!loan) return fail("Loan not found.");

  const f = await getEmailFacts(loan);
  if (!f.client) return fail("Client not found.");
  if (!f.available.includes(type)) {
    return fail("This email is not available for this loan right now.");
  }

  const recipient = f.client.email?.trim() ?? "";
  if (!recipient) {
    return fail(
      "This client has no email address. Add one on the client page first.",
    );
  }
  if (!z.email().safeParse(recipient).success) {
    return fail(
      "The client's email address looks invalid. Correct it on the client page.",
    );
  }

  let payment: EmailContext["payment"] = null;
  let paymentId: string | null = null;
  if (type === "Repayment Receipt") {
    const idx = transactionId
      ? f.repayments.findIndex((r) => r.id === transactionId)
      : f.repayments.length - 1;
    if (idx < 0) return fail("Select a payment for the receipt.");
    const r = f.repayments[idx];
    payment = {
      amount: r.amount,
      date: r.transactionDate,
      method: r.paymentMethod,
      reference: r.referenceNumber,
      balanceAfter: outstandingBalance(
        loan.totalDue,
        sumAmounts(f.repayments.slice(0, idx + 1).map((x) => x.amount)),
      ),
    };
    paymentId = r.id;
  }

  const ctx: EmailContext = {
    type,
    clientName: f.client.fullName,
    loanRef: loan.id.slice(0, 8),
    principal: loan.principalAmount,
    interestRate: loan.interestRate,
    interestAmount: loan.interestAmount,
    totalDue: loan.totalDue,
    issuedAt: loan.issuedAt,
    dueAt: loan.dueAt,
    repaid: f.repaid,
    balance: f.balance,
    previousLoanRef: loan.previousLoanId
      ? loan.previousLoanId.slice(0, 8)
      : null,
    proposal: f.proposal,
    payment,
    agreement: loan.previousLoanId
      ? {
          method: loan.approvalMethod,
          agreedOn: loan.carryForwardAt ? pngDate(loan.carryForwardAt) : null,
        }
      : null,
    completedOn: loan.completedAt ? pngDate(loan.completedAt) : null,
  };

  return {
    ok: true,
    email: buildEmail(ctx),
    recipient,
    clientId: f.client.id,
    clientName: f.client.fullName,
    transactionId: paymentId,
  };
}
