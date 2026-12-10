import { describe, expect, it } from "vitest";
import { phoneKey } from "../lib/phone";

describe("phoneKey", () => {
  it("gives the same key for every way of writing the same number", () => {
    for (const v of [
      "71234567",
      "7123 4567",
      "7123-4567",
      "+675 7123 4567",
      "+67571234567",
      "675 7123 4567",
      "67571234567",
      "00675 7123 4567",
      "0067571234567",
      "  7123 4567  ",
    ]) {
      expect(phoneKey(v), v).toBe("1234567");
    }
  });
  it("handles 7-digit local numbers", () => {
    expect(phoneKey("123 4567")).toBe("1234567");
    expect(phoneKey("+675 123 4567")).toBe("1234567");
  });
  it("does not strip 675 from a number that begins with it", () => {
    expect(phoneKey("67512345")).toBe("7512345");
  });
  it("different numbers give different keys", () => {
    expect(phoneKey("7123 4567")).not.toBe(phoneKey("7123 4568"));
  });
  it("rejects bad input", () => {
    for (const v of [
      "",
      "   ",
      "123",
      "123456",
      "712345678901",
      "abcdefgh",
      "7123 456a",
      "+++71234567",
      "7123;4567",
      "71234567'--",
    ]) {
      expect(phoneKey(v), v).toBeNull();
    }
  });
  it("rejects values that are not text", () => {
    for (const v of [null, undefined, 71234567, {}, ["71234567"]]) {
      expect(phoneKey(v)).toBeNull();
    }
  });
});
