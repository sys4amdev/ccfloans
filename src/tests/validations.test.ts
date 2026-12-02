import { describe, expect, it } from "vitest";
import {
  accountEditSchema,
  accountSchema,
  applicationSchema,
  clientCreateSchema,
  clientSchema,
} from "@/lib/validations";

const valid = {
  fullName: "John Kila",
  phone: "7123 4567",
  email: "",
  address: "",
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
