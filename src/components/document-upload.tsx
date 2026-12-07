// src/components/document-upload.tsx

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FileUp,
  Loader2,
  Upload,
} from "lucide-react";
import {
  ALLOWED_FILE_LABEL,
  documentTarget,
  MAX_FILE_BYTES,
  type UploadDocumentType,
} from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: string; label: string };
type PaymentOption = Option & {
  kind: "Disbursement" | "Repayment";
  method: string;
};

export function DocumentUploadForm({
  clientId,
  loanId,
  loans = [],
  payments = [],
  types,
}: {
  clientId: string;
  loanId?: string;
  loans?: Option[];
  payments?: PaymentOption[];
  types: UploadDocumentType[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<UploadDocumentType | "">("");
  const [pickedLoan, setPickedLoan] = useState<string | null>(null);
  const [pickedPayment, setPickedPayment] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const target = type ? documentTarget[type] : null;
  const availablePayments = payments.filter((p) =>
    type === "Repayment Receipt"
      ? p.kind === "Repayment"
      : type === "Bank Transfer Proof"
        ? p.method === "Bank Transfer"
        : true,
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);

    const file = fileRef.current?.files?.[0];
    if (!type) return setError("Select the type of document.");
    if (!file) return setError("Choose a file to upload.");
    if (file.size > MAX_FILE_BYTES)
      return setError("This file is too large. The maximum is 4 MB.");
    if (target === "loan" && !loanId && !pickedLoan)
      return setError("Select the loan this belongs to.");
    if (target === "transaction" && !pickedPayment)
      return setError("Select the payment this belongs to.");

    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("documentType", type);
      body.set("clientId", clientId);
      if (target !== "transaction") {
        const l = loanId ?? pickedLoan;
        if (l) body.set("loanId", l);
      } else {
        body.set("transactionId", pickedPayment ?? "");
      }
      if (description.trim()) body.set("description", description.trim());

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setDone(`Uploaded: ${data.fileName}`);
        if (fileRef.current) fileRef.current.value = "";
        setDescription("");
        setPickedPayment("");
        router.refresh();
      } else {
        setError(data?.error ?? "Upload failed. Please try again.");
      }
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-xl border bg-card p-4 sm:p-6"
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <FilePlus2 className="size-5" aria-hidden />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-semibold">Add a document</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Upload supporting documents for this client, loan, or payment.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Document Type */}
        <div className="space-y-2">
          <Label htmlFor="doc-type">Type of document</Label>

          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as UploadDocumentType);
              setPickedPayment("");
              setError(null);
            }}
          >
            <SelectTrigger id="doc-type" className="h-11 w-full">
              <SelectValue placeholder="Select a document type" />
            </SelectTrigger>

            <SelectContent>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Payment Selection */}
        {target === "transaction" && (
          <div className="space-y-2">
            <Label htmlFor="doc-payment">Payment</Label>

            <Select value={pickedPayment} onValueChange={setPickedPayment}>
              <SelectTrigger id="doc-payment" className="h-11 w-full">
                <SelectValue placeholder="Select a payment" />
              </SelectTrigger>

              <SelectContent>
                {availablePayments.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {availablePayments.length === 0 && (
              <p className="rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                {type === "Bank Transfer Proof"
                  ? "There is no bank transfer payment on this loan yet."
                  : "There is no repayment on this loan yet."}
              </p>
            )}
          </div>
        )}

        {/* Loan Selection */}
        {!loanId &&
          loans.length > 0 &&
          (target === "loan" || target === "client") && (
            <div className="space-y-2">
              <Label htmlFor="doc-loan">
                Loan
                {target === "client" && (
                  <span className="ml-1 font-normal text-muted-foreground">
                    (optional)
                  </span>
                )}
              </Label>

              <Select value={pickedLoan} onValueChange={setPickedLoan}>
                <SelectTrigger id="doc-loan" className="h-11 w-full">
                  <SelectValue placeholder="Select a loan" />
                </SelectTrigger>

                <SelectContent>
                  {loans.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

        {/* File Upload */}
        <div className="space-y-2">
          <Label htmlFor="doc-file">Choose file</Label>

          <div className="rounded-xl border border-dashed bg-muted/20 p-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileUp className="size-5" aria-hidden />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Select a document</p>
                <p className="text-xs text-muted-foreground">
                  PDF, JPG, PNG or WebP
                </p>
              </div>
            </div>

            <Input
              id="doc-file"
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="mt-3 h-auto w-full cursor-pointer text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-xs file:font-medium file:text-primary hover:file:bg-primary/20"
            />

            <p className="mt-2 text-xs text-muted-foreground">
              {ALLOWED_FILE_LABEL}.
            </p>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="doc-description">
            Notes
            <span className="ml-1 font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>

          <Input
            id="doc-description"
            value={description}
            maxLength={200}
            autoComplete="off"
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a short description..."
            className="h-11 w-full"
          />

          <p className="text-right text-xs text-muted-foreground">
            {description.length}/200
          </p>
        </div>
      </div>

      {/* Feedback */}
      <div aria-live="polite" className="space-y-2">
        {done && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <p>{done}</p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </div>

      {/* Submit */}
      <div className="border-t pt-4">
        <Button
          variant="slide"
          type="submit"
          disabled={busy}
          className="h-11 w-full"
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Uploading...
            </>
          ) : (
            <>
              <Upload className="size-4" aria-hidden />
              Upload Document
            </>
          )}
        </Button>

        <p className="mt-2 text-center text-xs text-muted-foreground">
          Ensure the document belongs to the correct client or loan.
        </p>
      </div>
    </form>
  );
}
