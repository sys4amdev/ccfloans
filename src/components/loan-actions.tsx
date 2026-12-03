// src/components/loan-actions.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Ban, Banknote, CheckCircle2, Loader2 } from "lucide-react";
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
import { Field } from "@/components/forms/application-form";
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
    <div className="space-y-1.5">
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onChange(v === true)}
          aria-invalid={!!error}
          className="mt-0.5"
        />
        <Label htmlFor={id} className="font-normal leading-snug">
          {children}
        </Label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------- Approve ----------------

export function ApproveLoanDialog({
  loanId,
  summary,
}: {
  loanId: string;
  summary: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaults: ApproveValues = {
    approvalMethod: "" as ApproveValues["approvalMethod"],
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
          <Button>
            <CheckCircle2 aria-hidden /> Approve Loan
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Approve Loan</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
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
            id="approve-note"
            label="Note"
            optional
            error={errors.note?.message}
          >
            <Textarea id="approve-note" rows={3} {...register("note")} />
          </Field>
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
                I confirm the client has agreed to these terms. Once approved,
                the terms cannot be changed.
              </ConfirmCheckbox>
            )}
          />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Approving…
              </>
            ) : (
              "Approve Loan"
            )}
          </Button>
        </form>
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
}: {
  loanId: string;
  amountLabel: string;
  today: string;
  businessAccounts: Option[];
  clientAccounts: Option[];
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
          <Button variant="slide">
            <Banknote aria-hidden /> Record Payout
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Payout</DialogTitle>
          <DialogDescription>
            Record the money actually paid out to the client: {amountLabel}.
            This system does not send money.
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
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>

          {method === "Bank Transfer" && (
            <>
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
                    <Select value={field.value} onValueChange={field.onChange}>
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
            </>
          )}

          <Field
            id="referenceNumber"
            label="Reference Number"
            optional
            error={errors.referenceNumber?.message}
          >
            <Input
              id="referenceNumber"
              autoComplete="off"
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
            <Textarea id="disb-notes" rows={3} {...register("notes")} />
          </Field>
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
                I confirm this money has actually been paid out to the client.
              </ConfirmCheckbox>
            )}
          />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Saving…
              </>
            ) : (
              "Record Disbursement"
            )}
          </Button>
        </form>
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
          <Button variant="outline">
            <Ban aria-hidden /> Cancel Loan
          </Button>
        }
      />

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this loan?</DialogTitle>
          <DialogDescription>
            The loan is kept for your records but can no longer be approved or
            paid out. This cannot be undone.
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
          <Field
            id="cancel-reason"
            label="Reason"
            error={errors.reason?.message}
          >
            <Textarea id="cancel-reason" rows={3} {...register("reason")} />
          </Field>
          <Button
            type="submit"
            variant="destructive"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Cancelling…
              </>
            ) : (
              "Cancel Loan"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
