import { describe, expect, it } from "vitest";
import { isPrivatePath, parseConsent } from "../lib/cookie-consent";

describe("parseConsent", () => {
  it("reads the stored choice", () => {
    expect(parseConsent("ccf_cookie_consent=accepted")).toBe("accepted");
    expect(parseConsent("a=1; ccf_cookie_consent=declined; b=2")).toBe(
      "declined",
    );
  });
  it("returns null when there is no valid choice", () => {
    expect(parseConsent("")).toBeNull();
    expect(parseConsent("a=1; b=2")).toBeNull();
    expect(parseConsent("ccf_cookie_consent=")).toBeNull();
    expect(parseConsent("ccf_cookie_consent=maybe")).toBeNull();
  });
  it("ignores cookies that only have a similar name", () => {
    expect(parseConsent("xccf_cookie_consent=accepted")).toBeNull();
    expect(parseConsent("ccf_cookie_consent_old=accepted")).toBeNull();
  });
});

describe("isPrivatePath", () => {
  it("hides the banner on admin and sign-in pages", () => {
    for (const p of [
      "/dashboard",
      "/en/dashboard",
      "/clients",
      "/en/clients/ec723304-944e-4429-90a8-4507a7f667d8",
      "/loans/abc",
      "/new-loan",
      "/repayments",
      "/reports",
      "/setup",
      "/sign-in",
      "/sign-in/factor-one",
      "/access-denied",
    ]) {
      expect(isPrivatePath(p), p).toBe(true);
    }
  });
  it("shows it on public pages, including ones with similar names", () => {
    for (const p of [
      "/",
      "/en",
      "/en/contact",
      "/new-client",
      "/existing-client",
      "/en/existing-client",
      "/privacy-policy",
      "/en/privacy-policy",
    ]) {
      expect(isPrivatePath(p), p).toBe(false);
    }
  });
});
