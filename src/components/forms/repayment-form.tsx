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
import { Field } from "@/components/forms/application-form";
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
          <Button variant="slide" size={compact ? "sm" : "default"}>
            <Wallet aria-hidden /> Record Payment
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            {clientName ? `${clientName} · ` : ""}Outstanding balance{" "}
            {formatKina(balance)}. Record money you have actually received. This
            system does not collect payments.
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
            id="rp-amount"
            label="Amount Repaid (K)"
            error={errors.amount?.message}
          >
            <>
              <Input
                id="rp-amount"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={!!errors.amount}
                {...register("amount")}
              />
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() =>
                  setValue("amount", balance, { shouldValidate: true })
                }
              >
                Pay full balance ({formatKina(balance)})
              </Button>
            </>
          </Field>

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
                  <SelectTrigger id="rp-method" className="w-full">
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
                id="rp-business"
                label="Received into (CCFLoans account)"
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
                        <SelectTrigger id="rp-business" className="w-full">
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
                id="rp-client"
                label="Paid from (client account)"
                error={errors.clientAccountId?.message}
              >
                <Controller
                  control={control}
                  name="clientAccountId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="rp-client" className="w-full">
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
            id="rp-reference"
            label="Reference Number"
            optional
            error={errors.referenceNumber?.message}
          >
            <Input
              id="rp-reference"
              autoComplete="off"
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
              {...register("transactionDate")}
            />
          </Field>
          <Field
            id="rp-notes"
            label="Notes"
            optional
            error={errors.notes?.message}
          >
            <Textarea id="rp-notes" rows={3} {...register("notes")} />
          </Field>

          <div
            className="space-y-1 rounded-lg border p-3 text-sm"
            aria-live="polite"
          >
            <p className="font-semibold">Review</p>
            <dl className="grid grid-cols-2 gap-y-1">
              <dt className="text-muted-foreground">Outstanding balance now</dt>
              <dd>{formatKina(balance)}</dd>
              <dt className="text-muted-foreground">This payment</dt>
              <dd>{alloc ? formatKina(amountText) : "—"}</dd>
              <dt className="font-medium">Balance after payment</dt>
              <dd className="font-medium">
                {alloc?.ok ? formatKina(alloc.balanceAfter) : "—"}
              </dd>
            </dl>
            {alloc && !alloc.ok && alloc.reason === "overpayment" && (
              <p role="alert" className="text-destructive">
                This is more than the outstanding balance. Enter{" "}
                {formatKina(balance)} or less.
              </p>
            )}
            {alloc?.ok && alloc.fullyPaid && (
              <p className="font-medium">
                This payment clears the loan. It will be marked Paid.
              </p>
            )}
          </div>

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

          <Button
            type="submit"
            variant="slide"
            className="w-full"
            disabled={isSubmitting || (alloc !== null && !alloc.ok)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Saving…
              </>
            ) : (
              "Confirm and Save Payment"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
