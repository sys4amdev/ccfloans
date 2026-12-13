// src/components/loan-actions.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  AlertCircle,
  Ban,
  Banknote,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  approveLoan,
  cancelLoan,
  recordDisbursement,
} from "@/app/actions/loans";
import {
  approvalMethods,
  approveSchema,
  cancelSchema,
  disbursementSchema,
} from "@/lib/validations";
import { Field } from "@/components/forms/helper-configs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { isValidDate } from "@/lib/calculations";

type ApproveValues = z.infer<typeof approveSchema>;
type DisbursementValues = z.infer<typeof disbursementSchema>;
type CancelValues = z.infer<typeof cancelSchema>;
type Option = { id: string; label: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

export function ConfirmCheckbox({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3 rounded-lg p-2 -mx-2 transition-colors">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onChange(v === true)}
          aria-invalid={!!error}
          className="mt-0.5 size-5 shrink-0"
        />

        <Label
          htmlFor={id}
          className="cursor-pointer text-sm font-normal leading-relaxed"
        >
          {children}
        </Label>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

// ---------------- Approve ----------------
export function ApproveLoanDialog({
  loanId,
  summary,
  today,
}: {
  loanId: string;
  summary: string;
  today: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaults: ApproveValues = {
    approvalMethod: "" as ApproveValues["approvalMethod"],
    approvedOn: today,
    note: "",
    confirmed: false,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApproveValues>({
    resolver: zodResolver(approveSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const approvedOn = useWatch({
    control,
    name: "approvedOn",
    defaultValue: "",
  });
  const backdated = isValidDate(approvedOn) && approvedOn < today;

  async function onSubmit(values: ApproveValues) {
    setError(null);
    try {
      const r = await approveLoan(loanId, values);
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
          <Button className="w-full sm:w-auto">
            <CheckCircle2 aria-hidden />
            Approve Loan
          </Button>
        }
      />

      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-xl p-0 sm:w-full">
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-3 border-b px-4 py-4 text-left sm:px-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="size-5 text-primary" aria-hidden />
          </div>

          <div className="space-y-1.5">
            <DialogTitle className="text-lg font-semibold">
              Approve Loan
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {summary}
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Scrollable form content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {error && (
            <Alert variant="destructive" role="alert" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-5"
          >
            {/* Approval method */}
            <div className="space-y-2">
              <div className="space-y-1">
                <p className="text-sm font-semibold">Client Agreement</p>
                <p className="text-xs text-muted-foreground">
                  Select how the client accepted the loan terms.
                </p>
              </div>

              <Field
                id="approvalMethod"
                label="How did the client agree?"
                error={errors.approvalMethod?.message}
              >
                <Controller
                  control={control}
                  name="approvalMethod"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="approvalMethod" className="w-full">
                        <SelectValue placeholder="Select a method" />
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
                id="approvedOn"
                label="Date approved"
                error={errors.approvedOn?.message}
              >
                <>
                  <Input
                    id="approvedOn"
                    type="date"
                    max={today}
                    aria-invalid={!!errors.approvedOn}
                    {...register("approvedOn")}
                  />
                  {backdated && (
                    <p className="text-xs text-muted-foreground" role="status">
                      This approval will be recorded as a past date. The system
                      also records today as the date you entered it.
                    </p>
                  )}
                </>
              </Field>
            </div>

            {/* Additional note */}
            <Field
              id="approve-note"
              label="Note"
              optional
              error={errors.note?.message}
            >
              <Textarea
                id="approve-note"
                rows={3}
                placeholder="Add any additional approval details..."
                className="min-h-24 resize-y"
                {...register("note")}
              />
            </Field>

            {/* Confirmation */}
            <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" aria-hidden />
                <p className="text-sm font-semibold">Final Confirmation</p>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Approval confirms the client&apos;s agreement to the loan terms.
                Please verify this before proceeding.
              </p>

              <Controller
                control={control}
                name="confirmed"
                render={({ field }) => (
                  <ConfirmCheckbox
                    id="approve-confirmed"
                    checked={field.value}
                    onChange={field.onChange}
                    error={errors.confirmed?.message}
                  >
                    I confirm the client has agreed to these terms. Once
                    approved, the terms cannot be changed.
                  </ConfirmCheckbox>
                )}
              />
            </div>

            {/* Submit */}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Approving…
                </>
              ) : (
                <>
                  <CheckCircle2 aria-hidden />
                  Approve Loan
                </>
              )}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Disbursement ----------------

export function DisbursementDialog({
  loanId,
  amountLabel,
  today,
  businessAccounts,
  clientAccounts,
  minDate,
}: {
  loanId: string;
  amountLabel: string;
  today: string;
  businessAccounts: Option[];
  clientAccounts: Option[];
  minDate?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaults: DisbursementValues = {
    paymentMethod: "Cash",
    businessBankAccountId: "",
    clientAccountId: "none",
    referenceNumber: "",
    transactionDate: today,
    notes: "",
    confirmed: false,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DisbursementValues>({
    resolver: zodResolver(disbursementSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });
  const method = useWatch({ control, name: "paymentMethod" });

  async function onSubmit(values: DisbursementValues) {
    setError(null);
    try {
      const r = await recordDisbursement(loanId, values);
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
          <Button variant="slide" className="w-full sm:w-auto">
            <Banknote aria-hidden />
            Record Payout
          </Button>
        }
      />

      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-xl p-0 sm:w-full">
        <DialogHeader className="shrink-0 space-y-2 border-b px-4 py-4 text-left sm:px-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary/10">
            <Banknote className="size-5 text-primary" aria-hidden />
          </div>

          <DialogTitle className="text-lg font-semibold">
            Record Payout
          </DialogTitle>

          <DialogDescription className="text-sm leading-relaxed">
            Record the money actually paid out to the client:{" "}
            <strong className="font-semibold text-foreground">
              {amountLabel}
            </strong>
            . This system does not send money.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {error && (
            <Alert variant="destructive" role="alert" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-5"
          >
            {/* Payment method */}
            <Field
              id="paymentMethod"
              label="Payment Method"
              error={errors.paymentMethod?.message}
            >
              <Controller
                control={control}
                name="paymentMethod"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="paymentMethod" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Bank Transfer">
                        Bank Transfer
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            {/* Bank transfer details */}
            {method === "Bank Transfer" && (
              <div className="space-y-4 rounded-lg border bg-muted/20 p-3 sm:p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Transfer Details</p>
                  <p className="text-xs text-muted-foreground">
                    Specify the source and destination bank accounts.
                  </p>
                </div>

                <Field
                  id="businessBankAccountId"
                  label="Paid from (CCFLoans account)"
                  error={errors.businessBankAccountId?.message}
                >
                  <>
                    <Controller
                      control={control}
                      name="businessBankAccountId"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            id="businessBankAccountId"
                            className="w-full"
                          >
                            <SelectValue placeholder="Select an account" />
                          </SelectTrigger>
                          <SelectContent>
                            {businessAccounts.map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />

                    {businessAccounts.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No CCFLoans bank account has been added yet.
                      </p>
                    )}
                  </>
                </Field>

                <Field
                  id="clientAccountId"
                  label="Paid to (client account)"
                  error={errors.clientAccountId?.message}
                >
                  <Controller
                    control={control}
                    name="clientAccountId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger id="clientAccountId" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            Other or unregistered account
                          </SelectItem>
                          {clientAccounts.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>
            )}

            {/* Transaction information */}
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">Transaction Information</p>
                <p className="text-xs text-muted-foreground">
                  Enter the payout reference and date.
                </p>
              </div>

              <Field
                id="referenceNumber"
                label="Reference Number"
                optional
                error={errors.referenceNumber?.message}
              >
                <Input
                  id="referenceNumber"
                  autoComplete="off"
                  placeholder="Enter transaction reference"
                  {...register("referenceNumber")}
                />
              </Field>

              <Field
                id="transactionDate"
                label="Date Paid Out"
                error={errors.transactionDate?.message}
              >
                <Input
                  id="transactionDate"
                  type="date"
                  min={minDate}
                  max={today}
                  {...register("transactionDate")}
                />
              </Field>

              <Field
                id="disb-notes"
                label="Notes"
                optional
                error={errors.notes?.message}
              >
                <Textarea
                  id="disb-notes"
                  rows={3}
                  placeholder="Add any additional payout details..."
                  className="min-h-24 resize-y"
                  {...register("notes")}
                />
              </Field>
            </div>

            {/* Payout confirmation */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 sm:p-4">
              <div className="mb-2 space-y-1">
                <p className="text-sm font-semibold">Payout Confirmation</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Verify the transaction before recording this disbursement.
                </p>
              </div>

              <Controller
                control={control}
                name="confirmed"
                render={({ field }) => (
                  <ConfirmCheckbox
                    id="disb-confirmed"
                    checked={field.value}
                    onChange={field.onChange}
                    error={errors.confirmed?.message}
                  >
                    I confirm this money has actually been paid out to the
                    client.
                  </ConfirmCheckbox>
                )}
              />
            </div>

            {/* Submit */}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Saving…
                </>
              ) : (
                <>
                  <Banknote aria-hidden />
                  Record Disbursement
                </>
              )}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Cancel ----------------

export function CancelLoanDialog({ loanId }: { loanId: string }) {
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
      const r = await cancelLoan(loanId, values);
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
            <Ban aria-hidden />
            Cancel Loan
          </Button>
        }
      />

      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-xl p-4 sm:p-6">
        <DialogHeader className="space-y-3 text-left">
          <div className="flex size-11 items-center justify-center rounded-full bg-destructive/10">
            <Ban className="size-5 text-destructive" aria-hidden />
          </div>

          <div className="space-y-1.5">
            <DialogTitle className="text-lg">Cancel this loan?</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              The loan will be kept for your records but can no longer be
              approved or paid out. This action cannot be undone.
            </DialogDescription>
          </div>
        </DialogHeader>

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
            id="cancel-reason"
            label="Reason for cancellation"
            error={errors.reason?.message}
          >
            <Textarea
              id="cancel-reason"
              rows={4}
              placeholder="Explain why this loan is being cancelled..."
              className="min-h-28 resize-y"
              {...register("reason")}
            />
          </Field>

          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Cancelling…
                </>
              ) : (
                <>
                  <Ban aria-hidden />
                  Cancel Loan
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
