// src/components/reverse-payment-dialog.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AlertTriangle, Loader2, ShieldAlert, Undo2 } from "lucide-react";
import { reverseRepayment } from "@/app/actions/repayments";
import { reverseRepaymentSchema } from "@/lib/validations";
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
import { Textarea } from "@/components/ui/textarea";

type Values = z.infer<typeof reverseRepaymentSchema>;

export function ReversePaymentDialog({
  transactionId,
  amount,
  dateLabel,
  balanceAfter,
  reopens,
}: {
  transactionId: string;
  amount: string;
  dateLabel: string;
  balanceAfter: string;
  reopens: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaults: Values = { reason: "", confirmed: false };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(reverseRepaymentSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  async function onSubmit(values: Values) {
    setError(null);
    try {
      const r = await reverseRepayment(transactionId, values);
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
          <Button variant="outline" size="sm" className="w-full sm:w-auto">
            <Undo2 aria-hidden />
            Reverse
          </Button>
        }
      />

      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-xl p-0 sm:w-full">
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-3 border-b px-4 py-4 text-left sm:px-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-destructive/10">
            <Undo2 className="size-5 text-destructive" aria-hidden />
          </div>

          <div className="space-y-1.5">
            <DialogTitle className="text-lg font-semibold">
              Reverse this payment?
            </DialogTitle>

            <DialogDescription className="text-sm leading-relaxed">
              Use this for a payment recorded by mistake (wrong amount, date,
              method or loan). The payment is not deleted. It stays on the
              record marked Reversed and no longer counts toward the balance.
              Then record the correct payment.
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6">
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Payment summary */}
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3 sm:p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Payment being reversed
              </p>
              <p className="text-xl font-semibold tabular-nums">
                {formatKina(amount)}
              </p>
              <p className="text-sm text-muted-foreground">
                Recorded on {dateLabel}
              </p>
            </div>

            <div className="border-t pt-3">
              <dl className="flex items-center justify-between gap-3">
                <dt className="text-sm text-muted-foreground">
                  Outstanding balance after reversal
                </dt>
                <dd className="shrink-0 text-base font-semibold tabular-nums">
                  {formatKina(balanceAfter)}
                </dd>
              </dl>
            </div>
          </div>

          {/* Loan status warning */}
          {reopens && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <AlertTriangle
                className="mt-0.5 size-5 shrink-0 text-amber-600"
                aria-hidden
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Loan status will change</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This loan is currently marked Paid. Reversing this payment
                  will return it to Active.
                </p>
              </div>
            </div>
          )}

          {/* Reversal form */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-5"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold">Reversal Details</p>
              <p className="text-xs text-muted-foreground">
                Explain why this payment needs to be reversed.
              </p>
            </div>

            <Field id="rv-reason" label="Reason" error={errors.reason?.message}>
              <Textarea
                id="rv-reason"
                rows={3}
                placeholder="Explain why this payment was recorded incorrectly..."
                className="min-h-24 resize-y"
                {...register("reason")}
              />
            </Field>

            {/* Final confirmation */}
            <div className="space-y-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-destructive" aria-hidden />
                <p className="text-sm font-semibold">Final Confirmation</p>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                This action permanently changes the payment record.
              </p>

              <Controller
                control={control}
                name="confirmed"
                render={({ field }) => (
                  <ConfirmCheckbox
                    id="rv-confirmed"
                    checked={field.value}
                    onChange={field.onChange}
                    error={errors.confirmed?.message}
                  >
                    I understand this cannot be undone. If the payment was
                    reversed in error, I will record it again.
                  </ConfirmCheckbox>
                )}
              />
            </div>

            {/* Submit */}
            <Button
              type="submit"
              variant="destructive"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  Reversing…
                </>
              ) : (
                <>
                  <Undo2 aria-hidden />
                  Reverse Payment
                </>
              )}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
