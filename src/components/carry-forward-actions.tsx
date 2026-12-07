// src/components/carry-forward-actions.tsx

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Info,
  Loader2,
  Paperclip,
  Repeat,
} from "lucide-react";
import {
  cancelCarryForward,
  confirmCarryForward,
  proposeCarryForward,
} from "@/app/actions/carry-forward";
import {
  addDays,
  calculateLoan,
  DEFAULT_DURATION_DAYS,
} from "@/lib/calculations";
import { ALLOWED_FILE_LABEL, MAX_FILE_BYTES } from "@/lib/files";
import {
  approvalMethods,
  cancelSchema,
  confirmCfFormSchema,
  proposeSchema,
} from "@/lib/validations";
import { formatDate, formatKina } from "@/lib/utils";
import { Field } from "@/components/forms/helper-configs";
import { ConfirmCheckbox } from "@/components/loan-actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type ProposeValues = z.infer<typeof proposeSchema>;
type ConfirmValues = z.infer<typeof confirmCfFormSchema>;
type CancelValues = z.infer<typeof cancelSchema>;

export type ProposalView = {
  proposalId: string;
  carriedAmount: string;
  interestRate: string;
  interestAmount: string;
  totalDue: string;
  durationDays: number;
  dueAt: string;
};

const GENERIC_ERROR = "Something went wrong. Please try again.";

// ---------------- Propose ----------------

export function ProposeCarryForwardDialog({
  loanId,
  balance,
  minDate,
  today,
}: {
  loanId: string;
  balance: string;
  minDate: string;
  today: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // No default rate on purpose: the rate must be chosen for each arrangement
  const defaults: ProposeValues = {
    interestRate: "",
    durationDays: String(DEFAULT_DURATION_DAYS),
    startDate: today,
    reason: "",
    legalChecked: false,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProposeValues>({
    resolver: zodResolver(proposeSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const w = useWatch({ control });
  const check = proposeSchema
    .pick({ interestRate: true, durationDays: true, startDate: true })
    .safeParse({
      interestRate: w.interestRate ?? "",
      durationDays: w.durationDays ?? "",
      startDate: w.startDate ?? "",
    });
  // Convenience preview only. The server recalculates when you save.
  const preview = check.success
    ? {
        ...calculateLoan(balance, check.data.interestRate),
        dueAt: addDays(check.data.startDate, Number(check.data.durationDays)),
      }
    : null;

  async function onSubmit(values: ProposeValues) {
    setError(null);
    try {
      const r = await proposeCarryForward(loanId, values);
      if (r.ok) {
        setOpen(false);
        router.refresh();
      } else setError(r.error);
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset(defaults);
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button>
            <Repeat aria-hidden /> Carry Forward
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Carry-Forward Proposal</DialogTitle>
          <DialogDescription>
            This only saves a proposal. Nothing is charged and no new loan is
            created until the client agrees and you confirm it.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <p className="text-sm">
            Balance to carry forward: <strong>{formatKina(balance)}</strong>
          </p>
          <Field
            id="cf-rate"
            label="Proposed Interest Rate (%)"
            error={errors.interestRate?.message}
          >
            <Input
              id="cf-rate"
              inputMode="decimal"
              autoComplete="off"
              {...register("interestRate")}
            />
          </Field>
          <Field
            id="cf-duration"
            label="New Loan Duration (days)"
            error={errors.durationDays?.message}
          >
            <Input
              id="cf-duration"
              inputMode="numeric"
              autoComplete="off"
              {...register("durationDays")}
            />
          </Field>
          <Field
            id="cf-start"
            label="Start Date"
            error={errors.startDate?.message}
          >
            <Input
              id="cf-start"
              type="date"
              min={minDate}
              max={today}
              {...register("startDate")}
            />
          </Field>
          <Field id="cf-reason" label="Reason" error={errors.reason?.message}>
            <Textarea id="cf-reason" rows={3} {...register("reason")} />
          </Field>

          <div
            className="space-y-1 rounded-lg border p-3 text-sm"
            aria-live="polite"
          >
            <p className="font-semibold">Proposed terms (preview)</p>
            {preview ? (
              <dl className="grid grid-cols-2 gap-y-1">
                <dt className="text-muted-foreground">Carried balance</dt>
                <dd>{formatKina(preview.principal)}</dd>
                <dt className="text-muted-foreground">
                  Interest ({preview.interestRate}%)
                </dt>
                <dd>{formatKina(preview.interestAmount)}</dd>
                <dt className="font-medium">Proposed total</dt>
                <dd className="font-medium">{formatKina(preview.totalDue)}</dd>
                <dt className="text-muted-foreground">New due date</dt>
                <dd>{formatDate(preview.dueAt)}</dd>
              </dl>
            ) : (
              <p className="text-muted-foreground">
                Enter a rate, duration and start date to see the proposed terms.
              </p>
            )}
          </div>

          <Controller
            control={control}
            name="legalChecked"
            render={({ field }) => (
              <ConfirmCheckbox
                id="cf-legal"
                checked={field.value}
                onChange={field.onChange}
                error={errors.legalChecked?.message}
              >
                I have confirmed that this arrangement, including the interest,
                is legally permitted.
              </ConfirmCheckbox>
            )}
          />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Saving…
              </>
            ) : (
              "Save Proposal"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Evidence upload ----------------

export function EvidenceUpload({ loanId }: { loanId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError(null);
    setDone(null);
    if (file.size > MAX_FILE_BYTES) {
      setError("This file is too large. The maximum is 4 MB.");
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("loanId", loanId);
      body.set("documentType", "Carry-forward Agreement");
      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setDone(`Uploaded: ${data.fileName}`);
        router.refresh();
      } else {
        setError(data?.error ?? "Upload failed. Please try again.");
      }
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a file to upload"
        onChange={onChange}
      />
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> Uploading…
          </>
        ) : (
          <>
            <Paperclip aria-hidden /> Add a photo or document
          </>
        )}
      </Button>
      <p className="text-sm text-muted-foreground">{ALLOWED_FILE_LABEL}.</p>
      <div aria-live="polite">
        {done && <p className="text-sm">{done}</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------- Confirm ----------------

export function ConfirmCarryForwardDialog({
  loanId,
  proposal,
  attachedCount,
}: {
  loanId: string;
  proposal: ProposalView;
  attachedCount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaults: ConfirmValues = {
    agreementMethod: "" as ConfirmValues["agreementMethod"],
    evidenceNote: "",
    clientAgreed: false,
    legalChecked: false,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ConfirmValues>({
    resolver: zodResolver(confirmCfFormSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  async function onSubmit(values: ConfirmValues) {
    setError(null);
    try {
      const r = await confirmCarryForward(loanId, {
        ...values,
        proposalId: proposal.proposalId,
      });
      if (r.ok) {
        setOpen(false);
        router.push(`/en/loans/${r.id}`);
      } else setError(r.error);
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset(defaults);
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button className="w-full sm:w-auto">
            <CheckCircle2 aria-hidden />
            Client Agreed, Confirm
          </Button>
        }
      />

      <DialogContent className="flex max-h-dvh w-full flex-col gap-0 overflow-hidden rounded-none p-0 sm:max-h-[90vh] sm:max-w-lg sm:rounded-xl">
        {/* Header */}
        <div className="shrink-0 border-b px-4 py-5 sm:px-6">
          <DialogHeader className="gap-2">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-5" aria-hidden />
            </div>

            <DialogTitle className="text-xl font-semibold tracking-tight">
              Confirm Carry-Forward
            </DialogTitle>

            <DialogDescription className="text-sm leading-relaxed">
              Review the new loan terms and record the client&apos;s agreement.
              The new loan cycle will be{" "}
              <span className="font-semibold text-foreground">
                {formatKina(proposal.totalDue)}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {/* Important notice */}
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />

              <div className="space-y-1">
                <p className="text-sm font-medium">
                  Important: Review before confirming
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  The original loan and its terms remain unchanged. The existing
                  loan will be marked as Rolled Over. No money movement is
                  recorded.
                </p>
              </div>
            </div>
          </div>

          {/* Financial Summary */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">New loan breakdown</h3>
              <span className="text-xs text-muted-foreground">
                Carry-forward
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border bg-muted/20">
              <dl className="divide-y text-sm">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-muted-foreground">Carried balance</dt>
                  <dd className="font-medium tabular-nums">
                    {formatKina(proposal.carriedAmount)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-muted-foreground">
                    Interest ({proposal.interestRate}%)
                  </dt>
                  <dd className="font-medium tabular-nums">
                    {formatKina(proposal.interestAmount)}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="font-semibold">New total payable</dt>
                  <dd className="text-base font-bold tabular-nums text-primary">
                    {formatKina(proposal.totalDue)}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-3 border-t bg-muted/40 p-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">New due date</p>
                  <p className="text-sm font-semibold">
                    {formatDate(proposal.dueAt)}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    Supporting files
                  </p>
                  <p className="text-sm font-semibold">
                    {attachedCount} attached
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Evidence notice */}
          {attachedCount === 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                No supporting photo or document is attached. You may proceed
                with a written evidence note, but attaching documentation is
                recommended.
              </p>
            </div>
          )}

          {/* Agreement Form */}
          <section className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Agreement details</h3>
              <p className="text-xs text-muted-foreground">
                Record how the client accepted the new terms.
              </p>
            </div>

            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form
              id="carry-forward-form"
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="space-y-4"
            >
              <Field
                id="cf-method"
                label="How did the client agree?"
                error={errors.agreementMethod?.message}
              >
                <Controller
                  control={control}
                  name="agreementMethod"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="cf-method" className="h-11 w-full">
                        <SelectValue placeholder="Select agreement method" />
                      </SelectTrigger>
                      <SelectContent>
                        {approvalMethods.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field
                id="cf-evidence"
                label="Evidence note or reference"
                error={errors.evidenceNote?.message}
              >
                <Textarea
                  id="cf-evidence"
                  rows={4}
                  placeholder="E.g. Client confirmed via phone call on..."
                  className="min-h-24 resize-y"
                  {...register("evidenceNote")}
                />
              </Field>

              {/* Confirmations */}
              <div className="space-y-3 rounded-xl border p-4">
                <p className="text-sm font-semibold">Required confirmations</p>

                <Controller
                  control={control}
                  name="clientAgreed"
                  render={({ field }) => (
                    <ConfirmCheckbox
                      id="cf-agreed"
                      checked={field.value}
                      onChange={field.onChange}
                      error={errors.clientAgreed?.message}
                    >
                      The client has agreed to these exact terms.
                    </ConfirmCheckbox>
                  )}
                />

                <div className="border-t" />

                <Controller
                  control={control}
                  name="legalChecked"
                  render={({ field }) => (
                    <ConfirmCheckbox
                      id="cf-legal-confirm"
                      checked={field.value}
                      onChange={field.onChange}
                      error={errors.legalChecked?.message}
                    >
                      I have confirmed this arrangement is legally permitted.
                    </ConfirmCheckbox>
                  )}
                />
              </div>
            </form>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t bg-background px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <Button
            type="submit"
            form="carry-forward-form"
            className="h-11 w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Confirming...
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" aria-hidden />
                Confirm Carry-Forward
              </>
            )}
          </Button>

          <p className="mt-2 text-center text-xs text-muted-foreground">
            Please verify all details before confirming.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Cancel proposal ----------------

export function CancelProposalDialog({
  loanId,
  proposalId,
}: {
  loanId: string;
  proposalId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CancelValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
    mode: "onTouched",
  });

  async function onSubmit(values: CancelValues) {
    setError(null);
    try {
      const r = await cancelCarryForward(loanId, { ...values, proposalId });
      if (r.ok) {
        setOpen(false);
        router.refresh();
      } else setError(r.error);
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset({ reason: "" });
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" className="w-full sm:w-auto">
            <Ban className="size-4" aria-hidden />
            Cancel Proposal
          </Button>
        }
      />

      <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden p-0 sm:rounded-xl">
        {/* Header */}
        <DialogHeader className="space-y-2 border-b p-4 text-left sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
              <Ban className="size-5 text-destructive" aria-hidden />
            </div>

            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-base sm:text-lg">
                Cancel this proposal?
              </DialogTitle>

              <DialogDescription className="text-sm leading-relaxed">
                The original loan stays exactly as it is. Files already uploaded
                are kept on the loan.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Form */}
        <div className="p-4 sm:p-6">
          <div className="space-y-4">
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="space-y-5"
            >
              <Field
                id="cf-cancel-reason"
                label="Reason"
                error={errors.reason?.message}
              >
                <Textarea
                  id="cf-cancel-reason"
                  rows={4}
                  placeholder="Explain why this proposal is being cancelled..."
                  className="min-h-24 resize-y"
                  {...register("reason")}
                />
              </Field>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="submit"
                  variant="destructive"
                  className="h-11 w-full sm:w-auto"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      Cancelling…
                    </>
                  ) : (
                    <>
                      <Ban className="size-4" aria-hidden />
                      Cancel Proposal
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
