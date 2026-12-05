// src/components/forms/loan-form.tsx

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Landmark, Loader2 } from "lucide-react";
import { createLoan } from "@/app/actions/loans";
import {
  addDays,
  calculateLoan,
  DEFAULT_DURATION_DAYS,
  DEFAULT_RATE,
} from "@/lib/calculations";
import { loanSchema } from "@/lib/validations";
import { formatDate, formatKina } from "@/lib/utils";
import { Field } from "@/components/forms/helper-configs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "../ui/separator";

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
      if (r.ok) router.push(`/en/loans/${r.id}`);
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Loan Details */}
        <div className="lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Loan Information</CardTitle>
              <CardDescription>
                Enter the client and loan details to create a new loan
                application.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Client */}
                <div className="sm:col-span-2">
                  <Field
                    id="clientId"
                    label="Client"
                    error={errors.clientId?.message}
                  >
                    <Controller
                      control={control}
                      name="clientId"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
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
                </div>

                {/* Principal */}
                <Field
                  id="principalAmount"
                  label="Principal Amount (K)"
                  error={errors.principalAmount?.message}
                >
                  <Input
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="1000.00"
                    {...reg("principalAmount")}
                  />
                </Field>

                {/* Interest */}
                <Field
                  id="interestRate"
                  label="Interest Rate (%)"
                  error={errors.interestRate?.message}
                >
                  <Input
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="10"
                    {...reg("interestRate")}
                  />
                </Field>

                {/* Duration */}
                <Field
                  id="durationDays"
                  label="Loan Duration (Days)"
                  error={errors.durationDays?.message}
                >
                  <Input
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="30"
                    {...reg("durationDays")}
                  />
                </Field>

                {/* Issue Date */}
                <Field
                  id="issuedAt"
                  label="Issue Date"
                  error={errors.issuedAt?.message}
                >
                  <Input type="date" {...reg("issuedAt")} />
                </Field>
              </div>

              {/* Information */}
              <div className="mt-6 rounded-lg border bg-muted/40 p-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This loan will initially be saved as a Draft. You can review
                  and approve it before recording the actual payout. All loan
                  calculations are validated again on the server.
                </p>
              </div>

              {/* Actions */}
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  nativeButton={false}
                  variant="outline"
                  render={<Link href="/en/loans">Cancel</Link>}
                />

                <Button variant="slide" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2
                        className="mr-2 size-4 animate-spin"
                        aria-hidden
                      />
                      Saving...
                    </>
                  ) : (
                    "Save as Draft"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Calculation Preview */}
        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-6">
            <CardHeader>
              <CardTitle>Calculation Preview</CardTitle>
              <CardDescription>
                Estimated loan repayment breakdown.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {preview ? (
                <div className="space-y-5">
                  <div className="rounded-xl bg-primary/5 p-5">
                    <p className="text-sm text-muted-foreground">
                      Total Amount Due
                    </p>
                    <p className="mt-2 text-3xl font-bold tracking-tight">
                      {formatKina(preview.totalDue)}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">
                        Money Lent
                      </span>
                      <span className="font-medium">
                        {formatKina(preview.principal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">
                        Interest ({preview.interestRate}%)
                      </span>
                      <span className="font-medium">
                        {formatKina(preview.interestAmount)}
                      </span>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">Total Due</span>
                      <span className="text-lg font-bold">
                        {formatKina(preview.totalDue)}
                      </span>
                    </div>

                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">
                        Expected Repayment Date
                      </p>
                      <p className="mt-1 font-semibold">
                        {formatDate(preview.dueAt)}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    This is an estimated calculation. The final figures are
                    determined and verified by the server.
                  </p>
                </div>
              ) : (
                <div className="flex min-h-52 flex-col items-center justify-center text-center">
                  <div className="mb-3 rounded-full bg-muted p-4">
                    <Landmark className="size-7 text-muted-foreground" />
                  </div>
                  <p className="font-medium">No calculation yet</p>
                  <p className="mt-1 max-w-56 text-sm text-muted-foreground">
                    Enter a valid amount, interest rate, duration and issue date
                    to see your repayment breakdown.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
