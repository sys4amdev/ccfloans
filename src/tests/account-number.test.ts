import { describe, expect, it } from "vitest";
import { normalizeAccountNumber } from "../lib/account-number";

describe("normalizeAccountNumber", () => {
  it("returns digits only, ignoring spaces and dashes", () => {
    expect(normalizeAccountNumber("1000123456")).toBe("1000123456");
    expect(normalizeAccountNumber("1000 123 456")).toBe("1000123456");
    expect(normalizeAccountNumber("1000-123-456")).toBe("1000123456");
    expect(normalizeAccountNumber("  1000123456  ")).toBe("1000123456");
    expect(normalizeAccountNumber("0001234567")).toBe("0001234567");
  });
  it("accepts the shortest and longest allowed", () => {
    expect(normalizeAccountNumber("123456")).toBe("123456");
    expect(normalizeAccountNumber("1".repeat(20))).toBe("1".repeat(20));
  });
  it("rejects too short or too long", () => {
    expect(normalizeAccountNumber("12345")).toBeNull();
    expect(normalizeAccountNumber("1".repeat(21))).toBeNull();
    expect(normalizeAccountNumber("1".repeat(41))).toBeNull();
  });
  it("rejects anything that is not digits, spaces and dashes", () => {
    for (const v of [
      "",
      "   ",
      "abc",
      "abc1000123456",
      "1000123456a",
      "+1000123456",
      "-1000123456",
      "1000123456; drop table clients",
      "10001%3456",
      "１０００１２３４５６", // full-width digits
    ]) {
      expect(normalizeAccountNumber(v), v).toBeNull();
    }
  });
  it("rejects values that are not text", () => {
    for (const v of [null, undefined, 1000123456, {}, ["1000123456"]]) {
      expect(normalizeAccountNumber(v)).toBeNull();
    }
  });
});
