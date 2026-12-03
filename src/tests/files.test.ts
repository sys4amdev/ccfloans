import { describe, expect, it } from "vitest";
import {
  buildFileName,
  checkDocumentTarget,
  detectFileType,
  documentTarget,
  uploadDocumentTypes,
} from "@/lib/files";

const bytes = (...n: number[]) =>
  new Uint8Array([...n, ...new Array(20).fill(0)]);
const text = (s: string) => new TextEncoder().encode(s.padEnd(20, " "));

describe("detectFileType", () => {
  it("recognises allowed files by their contents", () => {
    expect(detectFileType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toEqual({
      mime: "application/pdf",
      ext: "pdf",
    });
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({
      mime: "image/jpeg",
      ext: "jpg",
    });
    expect(
      detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    ).toEqual({ mime: "image/png", ext: "png" });
    expect(
      detectFileType(
        bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50),
      ),
    ).toEqual({ mime: "image/webp", ext: "webp" });
  });
  it("rejects everything else", () => {
    expect(detectFileType(text("<html><script>alert(1)</script>"))).toBeNull();
    expect(detectFileType(text("MZ executable"))).toBeNull();
    expect(detectFileType(text("just some text"))).toBeNull();
    expect(detectFileType(new Uint8Array([0x25, 0x50]))).toBeNull();
    expect(
      detectFileType(
        bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45),
      ),
    ).toBeNull(); // WAV
  });
});

describe("buildFileName", () => {
  it("keeps a sensible name and uses the real extension", () => {
    expect(buildFileName("My Agreement (1).JPG", "jpg")).toBe(
      "My Agreement (1).jpg",
    );
    expect(buildFileName("agreement.exe", "pdf")).toBe("agreement.pdf");
  });
  it("removes paths and unsafe characters", () => {
    expect(buildFileName("../../etc/passwd", "pdf")).toBe("passwd.pdf");
    expect(buildFileName("C:\\Users\\me\\scan.png", "png")).toBe("scan.png");
    expect(buildFileName("<script>.png", "png")).toBe("script.png");
    expect(buildFileName('a"b.pdf', "pdf")).toBe("a_b.pdf");
  });
  it("falls back to a default name", () => {
    expect(buildFileName("", "pdf")).toBe("document.pdf");
    expect(buildFileName("...", "png")).toBe("document.png");
    expect(buildFileName(".env", "png")).toBe("document.png");
  });
  it("limits the length", () => {
    expect(
      buildFileName("a".repeat(300) + ".pdf", "pdf").length,
    ).toBeLessThanOrEqual(84);
  });
});

// phase 9
describe("document types", () => {
  it("every type has an attachment rule", () => {
    for (const t of uploadDocumentTypes)
      expect(documentTarget[t], t).toBeDefined();
    expect(documentTarget["Repayment Receipt"]).toBe("transaction");
    expect(documentTarget["Bank Transfer Proof"]).toBe("transaction");
    expect(documentTarget["Loan Agreement"]).toBe("loan");
    expect(documentTarget["Other"]).toBe("client");
  });
});

describe("checkDocumentTarget", () => {
  it("a receipt must go on a repayment", () => {
    expect(
      checkDocumentTarget("Repayment Receipt", { txType: "Repayment" }),
    ).toBeNull();
    expect(
      checkDocumentTarget("Repayment Receipt", { txType: "Disbursement" }),
    ).not.toBeNull();
  });
  it("bank transfer proof must go on a bank transfer payment", () => {
    expect(
      checkDocumentTarget("Bank Transfer Proof", { txMethod: "Bank Transfer" }),
    ).toBeNull();
    expect(
      checkDocumentTarget("Bank Transfer Proof", { txMethod: "Cash" }),
    ).not.toBeNull();
  });
  it("carry-forward evidence needs an open loan", () => {
    expect(
      checkDocumentTarget("Carry-forward Agreement", { loanStatus: "Active" }),
    ).toBeNull();
    expect(
      checkDocumentTarget("Carry-forward Agreement", { loanStatus: "Overdue" }),
    ).toBeNull();
    for (const s of ["Draft", "Approved", "Paid", "RolledOver", "Cancelled"]) {
      expect(
        checkDocumentTarget("Carry-forward Agreement", { loanStatus: s }),
        s,
      ).not.toBeNull();
    }
  });
  it("other documents have no extra rules", () => {
    expect(checkDocumentTarget("Other", {})).toBeNull();
    expect(
      checkDocumentTarget("Loan Agreement", { loanStatus: "Paid" }),
    ).toBeNull();
    expect(
      checkDocumentTarget("Approval Evidence", { loanStatus: "Cancelled" }),
    ).toBeNull();
  });
});
