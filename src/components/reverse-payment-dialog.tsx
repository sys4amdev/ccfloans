// src/components/reverse-payment-dialog.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Undo2 } from "lucide-react";
import { reverseRepayment } from "@/app/actions/repayments";
import { reverseRepaymentSchema } from "@/lib/validations";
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
          <Button variant="outline" size="sm">
            <Undo2 aria-hidden /> Reverse
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reverse this payment?</DialogTitle>
          <DialogDescription>
            Use this for a payment recorded by mistake (wrong amount, date,
            method or loan). The payment is not deleted. It stays on the record
            marked Reversed and no longer counts toward the balance. Then record
            the correct payment.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <dl className="grid grid-cols-2 gap-y-1 rounded-lg border p-3 text-sm">
          <dt className="text-muted-foreground">Payment</dt>
          <dd>
            {formatKina(amount)} on {dateLabel}
          </dd>
          <dt className="font-medium">Outstanding balance after</dt>
          <dd className="font-medium">{formatKina(balanceAfter)}</dd>
        </dl>
        {reopens && (
          <p className="text-sm font-medium">
            This loan is marked Paid. It will go back to Active.
          </p>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <Field id="rv-reason" label="Reason" error={errors.reason?.message}>
            <Textarea id="rv-reason" rows={3} {...register("reason")} />
          </Field>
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
                I understand this cannot be undone. If the payment was reversed
                in error, I will record it again.
              </ConfirmCheckbox>
            )}
          />
          <Button
            type="submit"
            variant="destructive"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Reversing…
              </>
            ) : (
              "Reverse Payment"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
