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
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="w-full min-w-0 space-y-5 sm:space-y-6"
    >
      {serverError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-5">
        {/* Loan Details */}
        <div className="min-w-0 lg:col-span-3">
          <Card className="min-w-0">
            <CardHeader className="space-y-1.5 p-4 sm:p-6">
              <CardTitle className="text-xl sm:text-2xl font-light">
                Loan Information
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Enter the client and loan details to create a new loan
                application.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 p-4 pt-0 sm:space-y-6 sm:p-6 sm:pt-0">
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                {/* Client */}
                <div className="min-w-0 sm:col-span-2">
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
                <div className="min-w-0">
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
                </div>

                {/* Interest */}
                <div className="min-w-0">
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
                </div>

                {/* Duration */}
                <div className="min-w-0">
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
                </div>

                {/* Issue Date */}
                <div className="min-w-0">
                  <Field
                    id="issuedAt"
                    label="Issue Date"
                    error={errors.issuedAt?.message}
                  >
                    <Input type="date" {...reg("issuedAt")} />
                  </Field>
                </div>
              </div>

              {/* Information */}
              <div className="rounded-lg border bg-muted/40 p-3.5 sm:p-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This loan will initially be saved as a Draft. You can review
                  and approve it before recording the actual payout. All loan
                  calculations are validated again on the server.
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
                <Button
                  nativeButton={false}
                  variant="outline"
                  className="w-full sm:w-auto"
                  render={<Link href="/en/loans">Cancel</Link>}
                />

                <Button
                  variant="slide"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto"
                >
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
        <div className="min-w-0 lg:col-span-2">
          <Card className="min-w-0 lg:sticky lg:top-6">
            <CardHeader className="space-y-1.5 p-4 sm:p-6">
              <CardTitle className="text-xl sm:text-2xl font-light">
                Calculation Preview
              </CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Estimated loan repayment breakdown.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              {preview ? (
                <div className="space-y-5">
                  <div className="rounded-xl bg-primary/5 p-4 sm:p-5">
                    <p className="text-sm text-muted-foreground">
                      Total Amount Due
                    </p>
                    <p className="mt-2 wrap-break-word text-2xl font-bold tracking-tight sm:text-3xl">
                      {formatKina(preview.totalDue)}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">
                        Money Lent
                      </span>
                      <span className="text-right text-sm font-medium sm:text-base">
                        {formatKina(preview.principal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">
                        Interest ({preview.interestRate}%)
                      </span>
                      <span className="text-right text-sm font-medium sm:text-base">
                        {formatKina(preview.interestAmount)}
                      </span>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">Total Due</span>
                      <span className="text-right text-lg font-bold">
                        {formatKina(preview.totalDue)}
                      </span>
                    </div>

                    <div className="rounded-lg border p-3.5 sm:p-4">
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
                <div className="flex min-h-44 flex-col items-center justify-center px-3 py-6 text-center sm:min-h-52">
                  <div className="mb-3 rounded-full bg-muted p-4">
                    <Landmark className="size-7 text-muted-foreground" />
                  </div>
                  <p className="font-medium">No calculation yet</p>
                  <p className="mt-1 max-w-56 text-sm leading-relaxed text-muted-foreground">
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
