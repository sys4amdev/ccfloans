import { describe, expect, it } from "vitest";
import {
  bestNameMatch,
  compareNames,
  requestAlerts,
  requestSubject,
} from "../lib/existing-request";
import {
  existingApplicationSchema,
  existingApplicationServerSchema,
  verifyClientSchema,
} from "../lib/validations";
import { hitVerifyAccountLimit, hitVerifyIpLimit } from "../lib/limiter";

describe("compareNames", () => {
  it("matches the same name written differently", () => {
    expect(compareNames("John Kila", "john kila")).toBe("match");
    expect(compareNames("  JOHN   KILA ", "John Kila")).toBe("match");
    expect(compareNames("Kila John", "John Kila")).toBe("match");
    expect(compareNames("José Kila", "Jose Kila")).toBe("match");
    expect(compareNames("O'Brien", "OBrien")).toBe("match");
    expect(compareNames("Mary-Ann Tau", "Mary Ann Tau")).toBe("match");
  });
  it("partly matches when one name has extra words", () => {
    expect(compareNames("John Kila", "John Peter Kila")).toBe("partial");
    expect(compareNames("John Peter Kila", "John Kila")).toBe("partial");
    expect(compareNames("Kila", "John Kila")).toBe("partial");
  });
  it("does not match different people or empty names", () => {
    expect(compareNames("John Kila", "Mary Tau")).toBe("mismatch");
    expect(compareNames("John Smith", "John Kila")).toBe("mismatch");
    expect(compareNames("", "John Kila")).toBe("mismatch");
    expect(compareNames("John Kila", "")).toBe("mismatch");
    expect(compareNames("!!!", "???")).toBe("mismatch");
  });
});

describe("bestNameMatch", () => {
  it("takes the best result across every matching client", () => {
    expect(bestNameMatch("John Kila", ["Mary Tau", "John Kila"])).toBe("match");
    expect(bestNameMatch("John Kila", ["Mary Tau", "John Peter Kila"])).toBe(
      "partial",
    );
    expect(bestNameMatch("John Kila", ["Mary Tau"])).toBe("mismatch");
    expect(bestNameMatch("John Kila", [])).toBe("mismatch");
  });
});

describe("requestSubject", () => {
  it("has no flags for a normal request", () => {
    expect(
      requestSubject("Mary Tau", {
        differentAccount: false,
        nameMatch: "match",
      }),
    ).toBe("Existing Client Loan Request — Mary Tau");
    expect(
      requestSubject("Mary Tau", {
        differentAccount: false,
        nameMatch: "partial",
      }),
    ).toBe("Existing Client Loan Request — Mary Tau");
  });
  it("flags a different payout account and a name mismatch", () => {
    expect(
      requestSubject("Mary Tau", {
        differentAccount: true,
        nameMatch: "match",
      }),
    ).toBe("DIFFERENT ACCOUNT — Existing Client Loan Request — Mary Tau");
    expect(
      requestSubject("Mary Tau", {
        differentAccount: true,
        nameMatch: "mismatch",
      }),
    ).toBe(
      "DIFFERENT ACCOUNT · NAME MISMATCH — Existing Client Loan Request — Mary Tau",
    );
  });
  it("never lets a name break the subject line", () => {
    expect(
      requestSubject("Mary\r\nBcc: x@evil.com", {
        differentAccount: false,
        nameMatch: "match",
      }),
    ).not.toMatch(/[\r\n]/);
  });
});

describe("requestAlerts", () => {
  it("has nothing to say about a normal request", () => {
    expect(
      requestAlerts({
        differentAccount: false,
        nameMatch: "match",
        matchCount: 1,
      }),
    ).toEqual([]);
    expect(
      requestAlerts({
        differentAccount: false,
        nameMatch: "partial",
        matchCount: 1,
      }),
    ).toEqual([]);
  });
  it("warns about each risk", () => {
    const a = requestAlerts({
      differentAccount: true,
      nameMatch: "mismatch",
      matchCount: 2,
    });
    expect(a).toHaveLength(3);
    expect(a[0]).toContain("DIFFERENT PAYOUT ACCOUNT");
    expect(a[0]).toContain("confirmed it by phone");
    expect(a[1]).toContain("does not match");
    expect(a[2]).toContain("More than one client");
  });
});

describe("verifyClientSchema", () => {
  const ok = (o: object) =>
    verifyClientSchema.safeParse({
      accountNumber: "1000 123 456",
      phone: "7123 4567",
      ...o,
    }).success;
  it("accepts valid details in any format", () => {
    expect(ok({})).toBe(true);
    expect(ok({ accountNumber: "1000-123-456", phone: "+675 7123 4567" })).toBe(
      true,
    );
  });
  it("rejects bad details", () => {
    expect(ok({ accountNumber: "abc" })).toBe(false);
    expect(ok({ accountNumber: "123" })).toBe(false);
    expect(ok({ phone: "12" })).toBe(false);
    expect(ok({ phone: "" })).toBe(false);
  });
});

describe("existing client request validation", () => {
  const base = {
    fullName: "Mary Tau",
    amountRequested: "500.00",
    differentAccount: false,
    notes: "",
    consent: true,
  };
  const ok = (o: object) =>
    existingApplicationSchema.safeParse({ ...base, ...o }).success;

  it("accepts a normal request", () => expect(ok({})).toBe(true));
  it("needs a name, a valid amount and consent", () => {
    expect(ok({ fullName: "" })).toBe(false);
    expect(ok({ amountRequested: "0" })).toBe(false);
    expect(ok({ amountRequested: "1,000" })).toBe(false);
    expect(ok({ consent: false })).toBe(false);
  });
  it("a different payout account needs the bank details in the notes", () => {
    expect(ok({ differentAccount: true, notes: "" })).toBe(false);
    expect(ok({ differentAccount: true, notes: "BSP" })).toBe(false);
    expect(
      ok({ differentAccount: true, notes: "BSP, Mary Tau, 1000123456" }),
    ).toBe(true);
    expect(ok({ differentAccount: false, notes: "" })).toBe(true);
  });
  it("the server version also needs the verified details and a submission id", () => {
    const server = {
      ...base,
      accountNumber: "1000123456",
      phone: "7123 4567",
      submissionId: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
    };
    expect(existingApplicationServerSchema.safeParse(server).success).toBe(
      true,
    );
    expect(
      existingApplicationServerSchema.safeParse({
        ...server,
        submissionId: "x",
      }).success,
    ).toBe(false);
    expect(
      existingApplicationServerSchema.safeParse({
        ...server,
        differentAccount: true,
      }).success,
    ).toBe(false);
    const { phone: _phone, ...withoutPhone } = server;
    expect(
      existingApplicationServerSchema.safeParse(withoutPhone).success,
    ).toBe(false);
  });
});

describe("shared verification limits", () => {
  it("allows 6 attempts per account, then blocks", () => {
    const account = `acct-${Math.random()}`;
    for (let i = 0; i < 6; i++)
      expect(hitVerifyAccountLimit(account).limited).toBe(false);
    expect(hitVerifyAccountLimit(account).limited).toBe(true);
  });
  it("allows 8 attempts per IP, then blocks", () => {
    const ip = `ip-${Math.random()}`;
    for (let i = 0; i < 8; i++)
      expect(hitVerifyIpLimit(ip).limited).toBe(false);
    expect(hitVerifyIpLimit(ip).limited).toBe(true);
  });
});
