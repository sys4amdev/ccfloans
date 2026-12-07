// src/components/forms/repayment-form.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Wallet } from "lucide-react";
import { recordRepayment } from "@/app/actions/repayments";
import { allocateRepayment } from "@/lib/calculations";
import { repaymentAmountSchema, repaymentSchema } from "@/lib/validations";
import { formatKina } from "@/lib/utils";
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

type RepaymentValues = z.infer<typeof repaymentSchema>;
type Option = { id: string; label: string };

export function RepaymentDialog({
  loanId,
  clientName,
  balance,
  minDate,
  today,
  businessAccounts,
  clientAccounts,
  compact = false,
}: {
  loanId: string;
  clientName: string;
  balance: string;
  minDate: string;
  today: string;
  businessAccounts: Option[];
  clientAccounts: Option[];
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaults: RepaymentValues = {
    amount: "",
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RepaymentValues>({
    resolver: zodResolver(repaymentSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const method = useWatch({ control, name: "paymentMethod" });

  const amountText = useWatch({ control, name: "amount" }) ?? "";

  // Convenience preview only. The server checks everything again on save.
  // Passing the balance as "total due" with nothing repaid gives the same maths.
  const alloc = repaymentAmountSchema.safeParse(amountText).success
    ? allocateRepayment(balance, "0", amountText)
    : null;

  async function onSubmit(values: RepaymentValues) {
    setError(null);
    try {
      const r = await recordRepayment(loanId, values);
      if (r.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setError(r.error);
      }
    } catch {
      setError("Something went wrong. Please try again.");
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
          <Button
            variant="slide"
            size={compact ? "sm" : "default"}
            className="w-full sm:w-auto"
          >
            <Wallet aria-hidden />
            Record Payment
          </Button>
        }
      />

      <DialogContent
        className="
      flex h-dvh max-h-dvh w-full max-w-none
      flex-col gap-0 overflow-hidden rounded-none p-0
      sm:h-auto sm:max-h-[90vh] sm:max-w-lg
      sm:rounded-xl sm:p-0
    "
      >
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-3 border-b px-4 py-4 text-left sm:px-6 sm:py-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <Wallet className="size-5 text-primary" aria-hidden />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle className="text-lg font-semibold">
                Record Payment
              </DialogTitle>

              <DialogDescription className="text-sm leading-relaxed">
                {clientName ? `${clientName} · ` : ""}
                Record money you have actually received. This system does not
                collect payments.
              </DialogDescription>
            </div>
          </div>

          {/* Outstanding balance */}
          <div className="rounded-xl bg-muted/60 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Outstanding Balance
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">
              {formatKina(balance)}
            </p>
          </div>
        </DialogHeader>

        {/* Scrollable form area */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          <div className="space-y-4">
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form
              id="repayment-form"
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="space-y-5"
            >
              {/* Amount */}
              <Field
                id="rp-amount"
                label="Amount Repaid (K)"
                error={errors.amount?.message}
              >
                <div className="space-y-2">
                  <Input
                    id="rp-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.00"
                    aria-invalid={!!errors.amount}
                    className="h-12 text-base tabular-nums"
                    {...register("amount")}
                  />

                  <button
                    type="button"
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() =>
                      setValue("amount", balance, {
                        shouldValidate: true,
                      })
                    }
                  >
                    Pay full balance ({formatKina(balance)})
                  </button>
                </div>
              </Field>

              {/* Payment method */}
              <Field
                id="rp-method"
                label="Payment Method"
                error={errors.paymentMethod?.message}
              >
                <Controller
                  control={control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="rp-method" className="h-12 w-full">
                        <SelectValue placeholder="Select payment method" />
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
                <div className="space-y-4 rounded-xl border p-3 sm:p-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">
                      Bank Transfer Details
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Specify the accounts involved in this transaction.
                    </p>
                  </div>

                  {/* Business account */}
                  <Field
                    id="rp-business"
                    label="Received Into (CCF Loans Account)"
                    error={errors.businessBankAccountId?.message}
                  >
                    <Controller
                      control={control}
                      name="businessBankAccountId"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            id="rp-business"
                            className="h-12 w-full"
                          >
                            <SelectValue placeholder="Select receiving account" />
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
                      <p className="text-sm text-destructive">
                        No CCF Loans bank account has been added yet.
                      </p>
                    )}
                  </Field>

                  {/* Client account */}
                  <Field
                    id="rp-client"
                    label="Paid From (Client Account)"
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
                          <SelectTrigger id="rp-client" className="h-12 w-full">
                            <SelectValue placeholder="Select client account" />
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

              {/* Reference and date */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  id="rp-reference"
                  label="Reference Number"
                  optional
                  error={errors.referenceNumber?.message}
                >
                  <Input
                    id="rp-reference"
                    autoComplete="off"
                    placeholder="Transaction reference"
                    className="h-12"
                    {...register("referenceNumber")}
                  />
                </Field>

                <Field
                  id="rp-date"
                  label="Date Received"
                  error={errors.transactionDate?.message}
                >
                  <Input
                    id="rp-date"
                    type="date"
                    min={minDate}
                    max={today}
                    className="h-12 w-full"
                    {...register("transactionDate")}
                  />
                </Field>
              </div>

              {/* Notes */}
              <Field
                id="rp-notes"
                label="Notes"
                optional
                error={errors.notes?.message}
              >
                <Textarea
                  id="rp-notes"
                  rows={3}
                  placeholder="Add any additional payment details..."
                  className="min-h-24 resize-y"
                  {...register("notes")}
                />
              </Field>

              {/* Payment review */}
              <div
                className="space-y-3 rounded-xl border bg-muted/30 p-4"
                aria-live="polite"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm">Payment Summary</p>
                  <span className="text-xs text-muted-foreground">
                    Review before saving
                  </span>
                </div>

                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Outstanding balance
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatKina(balance)}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">This payment</dt>
                    <dd className="font-medium tabular-nums">
                      {alloc ? formatKina(amountText) : "—"}
                    </dd>
                  </div>

                  <div className="border-t pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="font-semibold">Remaining balance</dt>
                      <dd className="text-lg font-bold tabular-nums">
                        {alloc?.ok ? formatKina(alloc.balanceAfter) : "—"}
                      </dd>
                    </div>
                  </div>
                </dl>

                {alloc && !alloc.ok && alloc.reason === "overpayment" && (
                  <Alert variant="destructive" role="alert">
                    <AlertDescription>
                      This payment exceeds the outstanding balance. Enter{" "}
                      {formatKina(balance)} or less.
                    </AlertDescription>
                  </Alert>
                )}

                {alloc?.ok && alloc.fullyPaid && (
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                    <p className="text-sm font-medium">
                      This payment clears the loan.
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      The loan will be marked as Paid.
                    </p>
                  </div>
                )}
              </div>

              {/* Confirmation */}
              <Controller
                control={control}
                name="confirmed"
                render={({ field }) => (
                  <ConfirmCheckbox
                    id="rp-confirmed"
                    checked={field.value}
                    onChange={field.onChange}
                    error={errors.confirmed?.message}
                  >
                    I confirm this money has actually been received.
                  </ConfirmCheckbox>
                )}
              />
            </form>
          </div>
        </div>

        {/* Sticky footer */}
        <div className="shrink-0 border-t bg-background px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <Button
            type="submit"
            form="repayment-form"
            variant="slide"
            className="h-12 w-full text-sm sm:h-11"
            disabled={isSubmitting || (alloc !== null && !alloc.ok)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Saving Payment...
              </>
            ) : (
              <>
                <Wallet className="size-4" aria-hidden />
                Confirm and Save Payment
              </>
            )}
          </Button>

          <p className="mt-2 text-center text-xs text-muted-foreground">
            Please verify the payment details before confirming.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
