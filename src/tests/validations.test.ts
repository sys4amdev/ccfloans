// src/tests/validations.test.ts

import { describe, expect, it } from "vitest";
import {
  accountEditSchema,
  accountSchema,
  applicationSchema,
  cancelSchema,
  clientCreateSchema,
  clientSchema,
  disbursementSchema,
  repaymentSchema,
  approveSchema,
  loanSchema,
  confirmCfFormSchema,
  proposeSchema,
  cancelCfSchema,
  confirmCfSchema,
  sendEmailSchema,
  emailPreviewSchema,
  existingApplicationSchema,
} from "@/lib/validations";

const valid = {
  fullName: "John Kila",
  phone: "7123 4567",
  email: "",
  address: "Port Moresby",
  bankName: "BSP",
  accountName: "John Kila",
  accountNumber: "1000123456",
  branch: "",
  amountRequested: "500",
  preferredDuration: "",
  loanPurpose: "",
  notes: "",
  consent: true,
};

const client = {
  fullName: "Mary Tau",
  phone: "7123 4567",
  email: "",
  address: "",
  company: "",
  location: "",
  notes: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  branch: "",
};

const ok = (o: object) =>
  applicationSchema.safeParse({ ...valid, ...o }).success;

describe("application validation", () => {
  it("accepts a valid application", () => expect(ok({})).toBe(true));

  it("phone", () => {
    for (const p of [
      "71234567",
      "+675 7123 4567",
      "7123-4567",
      "0067571234567",
    ])
      expect(ok({ phone: p }), p).toBe(true);
    for (const p of ["", "123", "abcdefg", "712345678901"])
      expect(ok({ phone: p }), p).toBe(false);
  });

  it("email is optional but must be valid when given", () => {
    expect(ok({ email: "" })).toBe(true);
    expect(ok({ email: "a@b.com" })).toBe(true);
    expect(ok({ email: "not-an-email" })).toBe(false);
  });

  it("amount", () => {
    for (const a of ["500", "500.5", "500.50", "999999.99"])
      expect(ok({ amountRequested: a }), a).toBe(true);
    for (const a of [
      "",
      "0",
      "0.00",
      "-5",
      "abc",
      "1,000",
      "1000000",
      "500.555",
    ])
      expect(ok({ amountRequested: a }), a).toBe(false);
  });

  it("requires consent and required fields", () => {
    expect(ok({ consent: false })).toBe(false);
    for (const k of [
      "fullName",
      "phone",
      "bankName",
      "accountName",
      "accountNumber",
      "amountRequested",
    ])
      expect(ok({ [k]: "" }), k).toBe(false);
  });

  it("rejects bad account numbers", () => {
    expect(ok({ accountNumber: "12" })).toBe(false);
    expect(ok({ accountNumber: "abcd1234" })).toBe(false);
  });
});

describe("client validation", () => {
  it("accepts client details only (no bank account)", () => {
    expect(clientCreateSchema.safeParse(client).success).toBe(true);
    expect(clientSchema.safeParse(client).success).toBe(true);
  });
  it("accepts a complete bank account", () => {
    expect(
      clientCreateSchema.safeParse({
        ...client,
        bankName: "BSP",
        accountName: "Mary Tau",
        accountNumber: "1000 123 456",
      }).success,
    ).toBe(true);
  });
  it("rejects a partly filled bank account", () => {
    expect(
      clientCreateSchema.safeParse({ ...client, bankName: "BSP" }).success,
    ).toBe(false);
    expect(
      clientCreateSchema.safeParse({
        ...client,
        bankName: "BSP",
        accountName: "Mary Tau",
        accountNumber: "abc",
      }).success,
    ).toBe(false);
  });
  it("rejects a bad phone or missing name", () => {
    expect(clientSchema.safeParse({ ...client, phone: "12" }).success).toBe(
      false,
    );
    expect(clientSchema.safeParse({ ...client, fullName: "" }).success).toBe(
      false,
    );
  });
});

describe("bank account validation", () => {
  const acct = {
    bankName: "BSP",
    accountName: "Mary Tau",
    accountNumber: "1000123456",
    branch: "",
    isPrimary: false,
  };
  it("accepts a valid account", () => {
    expect(accountSchema.safeParse(acct).success).toBe(true);
  });
  it("requires an account number when adding", () => {
    expect(
      accountSchema.safeParse({ ...acct, accountNumber: "" }).success,
    ).toBe(false);
  });
  it("allows a blank account number when editing (keep current)", () => {
    expect(
      accountEditSchema.safeParse({ ...acct, accountNumber: "" }).success,
    ).toBe(true);
  });
  it("rejects a malformed account number when editing", () => {
    expect(
      accountEditSchema.safeParse({ ...acct, accountNumber: "abc" }).success,
    ).toBe(false);
  });
});

// phase 5: repayment validation
const loan = {
  clientId: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
  principalAmount: "1000",
  interestRate: "35",
  durationDays: "14",
  issuedAt: "2026-12-01",
};
const loanOk = (o: object) => loanSchema.safeParse({ ...loan, ...o }).success;

describe("loan validation", () => {
  it("accepts a valid loan", () => expect(loanOk({})).toBe(true));
  it("principal", () => {
    for (const a of [
      "",
      "0",
      "0.00",
      "-5",
      "abc",
      "1,000",
      "1000000",
      "10.555",
    ])
      expect(loanOk({ principalAmount: a }), a).toBe(false);
    expect(loanOk({ principalAmount: "100.10" })).toBe(true);
  });
  it("rate", () => {
    for (const r of ["", "101", "-1", "abc", "12.555"])
      expect(loanOk({ interestRate: r }), r).toBe(false);
    for (const r of ["0", "12.5", "100"])
      expect(loanOk({ interestRate: r }), r).toBe(true);
  });
  it("duration", () => {
    for (const d of ["", "0", "366", "abc", "1.5", "-3"])
      expect(loanOk({ durationDays: d }), d).toBe(false);
    for (const d of ["1", "14", "365"])
      expect(loanOk({ durationDays: d }), d).toBe(true);
  });
  it("date and client", () => {
    expect(loanOk({ issuedAt: "2026-02-30" })).toBe(false);
    expect(loanOk({ clientId: "" })).toBe(false);
  });
});

describe("approval, disbursement and cancel validation", () => {
  it("approval needs a method and confirmation", () => {
    const ok = { approvalMethod: "In person", note: "", confirmed: true };
    expect(approveSchema.safeParse(ok).success).toBe(true);
    expect(approveSchema.safeParse({ ...ok, approvalMethod: "" }).success).toBe(
      false,
    );
    expect(approveSchema.safeParse({ ...ok, confirmed: false }).success).toBe(
      false,
    );
  });
  const disb = {
    paymentMethod: "Cash",
    businessBankAccountId: "",
    clientAccountId: "none",
    referenceNumber: "",
    transactionDate: "2026-12-01",
    notes: "",
    confirmed: true,
  };
  it("cash disbursement needs no bank account", () => {
    expect(disbursementSchema.safeParse(disb).success).toBe(true);
  });
  it("bank transfer needs a CCFLoans account", () => {
    expect(
      disbursementSchema.safeParse({ ...disb, paymentMethod: "Bank Transfer" })
        .success,
    ).toBe(false);
    expect(
      disbursementSchema.safeParse({
        ...disb,
        paymentMethod: "Bank Transfer",
        businessBankAccountId: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
      }).success,
    ).toBe(true);
  });
  it("disbursement needs confirmation", () => {
    expect(
      disbursementSchema.safeParse({ ...disb, confirmed: false }).success,
    ).toBe(false);
  });
  it("cancel needs a reason", () => {
    expect(cancelSchema.safeParse({ reason: "" }).success).toBe(false);
    expect(
      cancelSchema.safeParse({ reason: "Client changed their mind" }).success,
    ).toBe(true);
  });
});

// Phase 6.
describe("repayment validation", () => {
  const pay = {
    amount: "500",
    paymentMethod: "Cash",
    businessBankAccountId: "",
    clientAccountId: "none",
    referenceNumber: "",
    transactionDate: "2026-12-01",
    notes: "",
    confirmed: true,
  };
  const payOk = (o: object) =>
    repaymentSchema.safeParse({ ...pay, ...o }).success;

  it("accepts a valid cash payment", () => expect(payOk({})).toBe(true));
  it("amount", () => {
    for (const a of ["500", "500.5", "1350.00", "1999999.98"])
      expect(payOk({ amount: a }), a).toBe(true);
    for (const a of [
      "",
      "0",
      "0.00",
      "-1",
      "abc",
      "1,000",
      "10.555",
      "12345678",
    ])
      expect(payOk({ amount: a }), a).toBe(false);
  });
  it("bank transfer needs the CCFLoans account", () => {
    expect(payOk({ paymentMethod: "Bank Transfer" })).toBe(false);
    expect(
      payOk({
        paymentMethod: "Bank Transfer",
        businessBankAccountId: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
      }),
    ).toBe(true);
  });
  it("needs a valid date and confirmation", () => {
    expect(payOk({ transactionDate: "2026-02-30" })).toBe(false);
    expect(payOk({ confirmed: false })).toBe(false);
  });
});

// phase 7: carry forward validation
describe("carry-forward validation", () => {
  const propose = {
    interestRate: "35",
    durationDays: "14",
    startDate: "2026-12-10",
    reason: "Client asked for more time to repay",
    legalChecked: true,
  };
  const pOk = (o: object) =>
    proposeSchema.safeParse({ ...propose, ...o }).success;

  it("accepts a valid proposal", () => expect(pOk({})).toBe(true));
  it("allows a 0% rate but needs one", () => {
    expect(pOk({ interestRate: "0" })).toBe(true);
    expect(pOk({ interestRate: "" })).toBe(false);
    expect(pOk({ interestRate: "101" })).toBe(false);
  });
  it("needs a real reason, a valid duration and date, and the legal tick", () => {
    expect(pOk({ reason: "short" })).toBe(false);
    expect(pOk({ durationDays: "0" })).toBe(false);
    expect(pOk({ startDate: "2026-02-30" })).toBe(false);
    expect(pOk({ legalChecked: false })).toBe(false);
  });

  const confirm = {
    agreementMethod: "In person",
    evidenceNote: "Signed copy photographed on 10 Dec",
    clientAgreed: true,
    legalChecked: true,
  };
  const cOk = (o: object) =>
    confirmCfFormSchema.safeParse({ ...confirm, ...o }).success;

  it("confirmation needs a method, a note and both ticks", () => {
    expect(cOk({})).toBe(true);
    expect(cOk({ agreementMethod: "" })).toBe(false);
    expect(cOk({ evidenceNote: "ok" })).toBe(false);
    expect(cOk({ clientAgreed: false })).toBe(false);
    expect(cOk({ legalChecked: false })).toBe(false);
  });
  it("confirmation and cancel need a proposal id", () => {
    const id = "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b";
    expect(
      confirmCfSchema.safeParse({ ...confirm, proposalId: id }).success,
    ).toBe(true);
    expect(confirmCfSchema.safeParse(confirm).success).toBe(false);
    expect(
      cancelCfSchema.safeParse({ reason: "Client declined", proposalId: id })
        .success,
    ).toBe(true);
    expect(
      cancelCfSchema.safeParse({ reason: "Client declined" }).success,
    ).toBe(false);
  });
});

// phase 8
describe("email request validation", () => {
  const id = "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b";
  it("accepts a valid preview request", () => {
    expect(
      emailPreviewSchema.safeParse({
        type: "Loan Confirmation",
        transactionId: "",
      }).success,
    ).toBe(true);
    expect(
      emailPreviewSchema.safeParse({
        type: "Repayment Receipt",
        transactionId: id,
      }).success,
    ).toBe(true);
  });
  it("rejects an unknown email type or bad payment id", () => {
    expect(
      emailPreviewSchema.safeParse({ type: "Newsletter", transactionId: "" })
        .success,
    ).toBe(false);
    expect(
      emailPreviewSchema.safeParse({
        type: "Repayment Receipt",
        transactionId: "abc",
      }).success,
    ).toBe(false);
  });
  it("sending needs an attempt id and confirmation", () => {
    const ok = {
      type: "Due Date Reminder",
      transactionId: "",
      attemptId: id,
      allowResend: false,
      confirmed: true,
    };
    expect(sendEmailSchema.safeParse(ok).success).toBe(true);
    expect(sendEmailSchema.safeParse({ ...ok, confirmed: false }).success).toBe(
      false,
    );
    expect(sendEmailSchema.safeParse({ ...ok, attemptId: "x" }).success).toBe(
      false,
    );
  });
});

// phase 12: Form Patch
describe("existing client application validation", () => {
  const ex = {
    fullName: "John Kila",
    accountNumber: "1000123456",
    amountRequested: "500",
    preferredDuration: "",
    notes: "",
    consent: true,
  };
  const exOk = (o: object) =>
    existingApplicationSchema.safeParse({ ...ex, ...o }).success;

  it("accepts a valid request", () => expect(exOk({})).toBe(true));
  it("needs name, account number, amount and consent", () => {
    expect(exOk({ fullName: "" })).toBe(false);
    expect(exOk({ accountNumber: "12" })).toBe(false);
    expect(exOk({ accountNumber: "abcd1234" })).toBe(false);
    expect(exOk({ amountRequested: "0" })).toBe(false);
    expect(exOk({ amountRequested: "1,000" })).toBe(false);
    expect(exOk({ consent: false })).toBe(false);
  });
});

const applicationResult = applicationSchema.safeParse(valid);

console.log(
  "\n--- APPLICATION VALIDATION ISSUES ---",
  applicationResult.success ? [] : applicationResult.error.issues,
);

const clientResult = clientCreateSchema.safeParse(client);

console.log(
  "\n--- CLIENT VALIDATION ISSUES ---",
  clientResult.success ? [] : clientResult.error.issues,
);
