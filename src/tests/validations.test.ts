import { describe, expect, it } from "vitest";
import {
  applicationSchema,
  clientEditSchema,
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
  bankName: "BSP",
  accountName: "Mary Tau",
  accountNumber: "1000123456",
  branch: "",
  notes: "",
};

describe("client validation", () => {
  it("accepts a valid client", () => {
    expect(clientSchema.safeParse(client).success).toBe(true);
  });
  it("requires an account number on create", () => {
    expect(
      clientSchema.safeParse({ ...client, accountNumber: "" }).success,
    ).toBe(false);
  });
  it("allows a blank account number on edit (keep current)", () => {
    expect(
      clientEditSchema.safeParse({ ...client, accountNumber: "" }).success,
    ).toBe(true);
  });
  it("rejects a malformed account number on edit", () => {
    expect(
      clientEditSchema.safeParse({ ...client, accountNumber: "abc" }).success,
    ).toBe(false);
  });
  it("rejects a bad phone", () => {
    expect(clientSchema.safeParse({ ...client, phone: "12" }).success).toBe(
      false,
    );
  });
});
