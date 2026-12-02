// src/components/forms/loan-form.tsx

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2 } from "lucide-react";
import { createLoan } from "@/app/actions/loans";
import {
  addDays,
  calculateLoan,
  DEFAULT_DURATION_DAYS,
  DEFAULT_RATE,
} from "@/lib/calculations";
import { loanSchema } from "@/lib/validations";
import { formatDate, formatKina } from "@/lib/utils";
import { Field } from "@/components/forms/application-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type LoanFormValues = z.infer<typeof loanSchema>;

const previewSchema = loanSchema.pick({
  principalAmount: true,
  interestRate: true,
  durationDays: true,
  issuedAt: true,
});

export function LoanForm({
  clients,
  today,
  defaultClientId,
}: {
  clients: { id: string; fullName: string; phone: string }[];
  today: string;
  defaultClientId: string;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoanFormValues>({
    resolver: zodResolver(loanSchema),
    defaultValues: {
      clientId: defaultClientId,
      principalAmount: "",
      interestRate: DEFAULT_RATE,
      durationDays: String(DEFAULT_DURATION_DAYS),
      issuedAt: today,
    },
    mode: "onTouched",
  });

  const w = useWatch({ control });
  const check = previewSchema.safeParse({
    principalAmount: w.principalAmount ?? "",
    interestRate: w.interestRate ?? "",
    durationDays: w.durationDays ?? "",
    issuedAt: w.issuedAt ?? "",
  });
  // Convenience preview only. The server recalculates everything on save.
  const preview = check.success
    ? {
        ...calculateLoan(check.data.principalAmount, check.data.interestRate),
        dueAt: addDays(check.data.issuedAt, Number(check.data.durationDays)),
      }
    : null;

  async function onSubmit(values: LoanFormValues) {
    setServerError(null);
    try {
      const r = await createLoan(values);
      if (r.ok) router.push(`/loans/${r.id}`);
      else setServerError(r.error);
    } catch {
      setServerError("Something went wrong. Please try again.");
    }
  }

  const reg = (name: Exclude<keyof LoanFormValues, "clientId">) => ({
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    ...register(name),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {serverError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <Field id="clientId" label="Client" error={errors.clientId?.message}>
        <Controller
          control={control}
          name="clientId"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="clientId"
                className="w-full"
                aria-invalid={!!errors.clientId}
              >
                <SelectValue placeholder="Select a client" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.fullName} — {c.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>

      <Field
        id="principalAmount"
        label="Principal Amount (K)"
        error={errors.principalAmount?.message}
      >
        <Input
          inputMode="decimal"
          autoComplete="off"
          placeholder="1000"
          {...reg("principalAmount")}
        />
      </Field>
      <Field
        id="interestRate"
        label="Interest Rate (%)"
        error={errors.interestRate?.message}
      >
        <Input
          inputMode="decimal"
          autoComplete="off"
          {...reg("interestRate")}
        />
      </Field>
      <Field
        id="durationDays"
        label="Loan Duration (days)"
        error={errors.durationDays?.message}
      >
        <Input
          inputMode="numeric"
          autoComplete="off"
          {...reg("durationDays")}
        />
      </Field>
      <Field id="issuedAt" label="Issue Date" error={errors.issuedAt?.message}>
        <Input type="date" {...reg("issuedAt")} />
      </Field>

      <Card aria-live="polite">
        <CardHeader>
          <CardTitle>Calculation Preview</CardTitle>
        </CardHeader>
        <CardContent>
          {preview ? (
            <dl className="grid grid-cols-2 gap-y-1">
              <dt className="text-muted-foreground">Money Lent</dt>
              <dd>{formatKina(preview.principal)}</dd>
              <dt className="text-muted-foreground">
                Interest ({preview.interestRate}%)
              </dt>
              <dd>{formatKina(preview.interestAmount)}</dd>
              <dt className="font-semibold">Total Due</dt>
              <dd className="font-semibold">{formatKina(preview.totalDue)}</dd>
              <dt className="text-muted-foreground">Loan Due Date</dt>
              <dd>{formatDate(preview.dueAt)}</dd>
            </dl>
          ) : (
            <p className="text-muted-foreground">
              Enter a valid amount, rate, duration and date to see the
              calculation.
            </p>
          )}
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        The loan is saved as a Draft. You approve it, and record the actual
        payout, on the next screen. The figures above are recalculated and
        checked on the server when you save.
      </p>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden /> Saving…
            </>
          ) : (
            "Save as Draft"
          )}
        </Button>
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link href="/loans">Cancel</Link>}
        />
      </div>
    </form>
  );
}
