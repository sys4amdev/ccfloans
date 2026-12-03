// src/tests/email-templates.test.ts

import { describe, expect, it } from "vitest";
import {
  availableEmailTypes,
  buildEmail,
  emailTypes,
  type EmailContext,
  type EmailFacts,
  type EmailType,
} from "@/lib/email-templates";

const base: EmailContext = {
  type: "Loan Confirmation",
  clientName: "Mary Tau",
  loanRef: "3f2b8c1e",
  principal: "1000.00",
  interestRate: "35.00",
  interestAmount: "350.00",
  totalDue: "1350.00",
  issuedAt: "2026-12-01",
  dueAt: "2026-12-15",
  repaid: "350.00",
  balance: "1000.00",
  previousLoanRef: null,
  proposal: null,
  payment: null,
  agreement: null,
  completedOn: null,
};

function ctxFor(
  type: EmailType,
  over: Partial<EmailContext> = {},
): EmailContext {
  return {
    ...base,
    type,
    proposal: {
      carriedAmount: "1000.00",
      interestRate: "35.00",
      interestAmount: "350.00",
      totalDue: "1350.00",
      dueAt: "2026-12-29",
    },
    payment: {
      amount: "350.00",
      date: "2026-12-05",
      method: "Cash",
      reference: null,
      balanceAfter: "1000.00",
    },
    previousLoanRef: "a1b2c3d4",
    agreement: { method: "In person", agreedOn: "2026-12-10" },
    completedOn: "2026-12-12",
    ...over,
  };
}

const FORBIDDEN = [
  "penalty",
  "penalties",
  "legal action",
  "court",
  "police",
  "additional interest",
  "extra interest",
  "late fee",
  "immediately",
  "final notice",
  "blacklist",
];

describe("email templates", () => {
  it.each(emailTypes)("%s builds a complete email", (type) => {
    const e = buildEmail(ctxFor(type));
    expect(e.subject).not.toMatch(/[\r\n]/);
    expect(e.subject).toContain("3f2b8c1e");
    expect(e.html).toContain("<!doctype html>");
    expect(e.html).toContain("Mary Tau");
    expect(e.text).toContain("Dear Mary Tau,");
    expect(e.text).not.toMatch(/<[a-z/]/i);
    expect(e.text).toContain("CCFLoans");
  });

  it.each(emailTypes)("%s uses respectful wording", (type) => {
    const e = buildEmail(ctxFor(type));
    const all = `${e.subject} ${e.text}`.toLowerCase();
    for (const word of FORBIDDEN) expect(all, word).not.toContain(word);
  });

  it("escapes HTML in the client name", () => {
    const e = buildEmail(
      ctxFor("Loan Confirmation", { clientName: "<script>alert(1)</script>" }),
    );
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
  });

  it("formats amounts and dates", () => {
    const e = buildEmail(ctxFor("Loan Confirmation"));
    expect(e.text).toContain("K1,000.00");
    expect(e.text).toContain("K1,350.00");
    expect(e.text).toContain("35.00%");
    expect(e.text).toContain("15 Dec 2026");
  });

  it("the overdue reminder never mentions interest", () => {
    const e = buildEmail(ctxFor("Overdue Reminder"));
    expect(e.text.toLowerCase()).not.toContain("interest");
  });

  it("the proposal is clearly only a proposal that can be declined", () => {
    const e = buildEmail(ctxFor("Carry-forward Proposal"));
    expect(e.text).toContain("This is a proposal only.");
    expect(e.text.toLowerCase()).toContain("free to decline");
    expect(e.text).toContain("K1,350.00");
    expect(e.text).toContain("29 Dec 2026");
  });

  it("the carry-forward confirmation names the earlier loan and agreement", () => {
    const e = buildEmail(ctxFor("Carry-forward Confirmation"));
    expect(e.text).toContain("a1b2c3d4");
    expect(e.text).toContain("In person");
    expect(e.text).toContain("10 Dec 2026");
  });

  it("the receipt shows the balance after the payment", () => {
    const e = buildEmail(
      ctxFor("Repayment Receipt", {
        payment: {
          amount: "500.00",
          date: "2026-12-06",
          method: "Bank Transfer",
          reference: "REF-9",
          balanceAfter: "500.00",
        },
      }),
    );
    expect(e.text).toContain("K500.00");
    expect(e.text).toContain("REF-9");
    expect(e.text).toContain("Amount still to pay after this payment: K500.00");
  });

  it("the completion email shows the total paid", () => {
    const e = buildEmail(
      ctxFor("Loan Completion Notification", { repaid: "1350.00" }),
    );
    expect(e.text).toContain("Total paid: K1,350.00");
    expect(e.text).toContain("12 Dec 2026");
  });

  it("refuses to build without the data it needs", () => {
    expect(() => buildEmail({ ...base, type: "Repayment Receipt" })).toThrow();
    expect(() =>
      buildEmail({ ...base, type: "Carry-forward Proposal" }),
    ).toThrow();
  });
});

describe("availableEmailTypes", () => {
  const facts: EmailFacts = {
    status: "Active",
    dueAt: "2026-12-15",
    approvalConfirmed: true,
    isCarryForwardCycle: false,
    balance: "1000.00",
    repaymentCount: 0,
    proposalPending: false,
    today: "2026-12-10",
  };
  const list = (o: Partial<EmailFacts>) =>
    availableEmailTypes({ ...facts, ...o });

  it("an open loan that is not due yet", () => {
    expect(list({})).toEqual(["Loan Confirmation", "Due Date Reminder"]);
  });
  it("a loan due today still gets the due date reminder", () => {
    expect(list({ dueAt: "2026-12-10" })).toContain("Due Date Reminder");
  });
  it("an overdue loan gets the overdue reminder, not the due date one", () => {
    const t = list({ dueAt: "2026-12-01" });
    expect(t).toContain("Overdue Reminder");
    expect(t).not.toContain("Due Date Reminder");
  });
  it("a pending proposal allows the proposal email", () => {
    expect(list({ dueAt: "2026-12-01", proposalPending: true })).toContain(
      "Carry-forward Proposal",
    );
    expect(list({ proposalPending: false })).not.toContain(
      "Carry-forward Proposal",
    );
  });
  it("a carried-forward cycle allows the confirmation", () => {
    expect(list({ isCarryForwardCycle: true })).toContain(
      "Carry-forward Confirmation",
    );
    expect(list({})).not.toContain("Carry-forward Confirmation");
  });
  it("receipts need a repayment", () => {
    expect(list({ repaymentCount: 2 })).toContain("Repayment Receipt");
    expect(list({ repaymentCount: 0 })).not.toContain("Repayment Receipt");
  });
  it("a paid loan gets the completion email and no reminders", () => {
    const t = list({ status: "Paid", balance: "0.00", repaymentCount: 3 });
    expect(t).toContain("Loan Completion Notification");
    expect(t).not.toContain("Due Date Reminder");
    expect(t).not.toContain("Overdue Reminder");
  });
  it("drafts, approved and cancelled loans get nothing", () => {
    for (const status of ["Draft", "Approved", "Cancelled"] as const) {
      expect(
        list({ status, approvalConfirmed: status === "Approved" }),
        status,
      ).toEqual([]);
    }
  });
});
