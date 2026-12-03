// src/lib/files.ts

export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export const ALLOWED_FILE_LABEL = "PDF, JPG, PNG or WebP, up to 4 MB";

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  sig.every((byte, i) => b[offset + i] === byte);

/** Identify a file by its actual contents. The name and browser-reported type are not trusted. */
export function detectFileType(
  b: Uint8Array,
): { mime: string; ext: string } | null {
  if (b.length < 12) return null;
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]))
    return { mime: "application/pdf", ext: "pdf" };
  if (startsWith(b, [0xff, 0xd8, 0xff]))
    return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    startsWith(b, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/** A safe display name that always carries the real extension. */
export function buildFileName(original: string, ext: string): string {
  const last = original.split(/[\\/]/).pop() ?? "";
  const base = last
    .replace(/\.[^.]*$/, "")
    .replace(/[^\w .()-]/g, "_")
    .replace(/^[ ._]+|[ ._]+$/g, "")
    .slice(0, 80);
  return `${base || "document"}.${ext}`;
}

// phase 9
export const uploadDocumentTypes = [
  "Loan Agreement",
  "Approval Evidence",
  "Carry-forward Agreement",
  "Repayment Receipt",
  "Bank Transfer Proof",
  "Other",
] as const;
export type UploadDocumentType = (typeof uploadDocumentTypes)[number];

/** What each type of document must be attached to. */
export const documentTarget: Record<
  UploadDocumentType,
  "loan" | "transaction" | "client"
> = {
  "Loan Agreement": "loan",
  "Approval Evidence": "loan",
  "Carry-forward Agreement": "loan",
  "Repayment Receipt": "transaction",
  "Bank Transfer Proof": "transaction",
  Other: "client",
};

/** Returns a message if the document does not fit what it is being attached to. */
export function checkDocumentTarget(
  type: UploadDocumentType,
  t: { loanStatus?: string; txType?: string; txMethod?: string },
): string | null {
  if (
    type === "Carry-forward Agreement" &&
    t.loanStatus !== "Active" &&
    t.loanStatus !== "Overdue"
  ) {
    return "Evidence can only be added while the loan is open.";
  }
  if (type === "Repayment Receipt" && t.txType !== "Repayment") {
    return "A receipt can only be attached to a repayment.";
  }
  if (type === "Bank Transfer Proof" && t.txMethod !== "Bank Transfer") {
    return "Bank transfer proof can only be attached to a bank transfer payment.";
  }
  return null;
}
