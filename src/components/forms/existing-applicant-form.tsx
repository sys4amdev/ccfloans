"use client";

import React, { useState, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, ArrowRight } from "lucide-react";
import { Field } from "./helper-configs";
import {
  existingApplicationSchema,
  type existingApplicationFormValues,
} from "@/lib/validations";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { submitExistingApplication } from "@/app/actions/apply";

const defaults: existingApplicationFormValues = {
  fullName: "",
  accountNumber: "",
  amountRequested: "",
  preferredDuration: "",
  notes: "",
  consent: false,
  hp: "",
};

export function ExistingClientForm() {
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const setSubmit = () => {
      setSubmissionId(crypto.randomUUID());
    };
    setSubmit();
  }, []);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<existingApplicationFormValues>({
    resolver: zodResolver(existingApplicationSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const field = (
    name: Exclude<keyof existingApplicationFormValues, "consent">,
  ) => ({
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    ...register(name),
  });

  async function onSubmit(values: existingApplicationFormValues) {
    setServerError(null);

    try {
      const result = await submitExistingApplication({
        ...values,
        submissionId,
      });
      if (result.ok) {
        setDone(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setServerError(result.error);
      }
    } catch {
      setServerError(
        "Something went wrong. Please check your connection and try again.",
      );
    }
  }

  function startAnother() {
    reset(defaults);
    setSubmissionId(crypto.randomUUID());
    setServerError(null);
    setDone(false);
  }

  if (done) {
    return (
      <div
        role="status"
        className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10"
      >
        <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-green-50">
          <CheckCircle2 className="size-9 text-green-600" aria-hidden />
        </div>

        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Application received
        </h2>

        <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
          Thank you. We will review your application and contact you. Submitting
          an application does not guarantee that a loan will be approved.
        </p>

        <Button variant="outline" onClick={startAnother} className="mt-6">
          Submit another application
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="w-full">
      {/* Error */}
      {serverError && (
        <Alert variant="destructive" role="alert" className="mb-4">
          <AlertTitle>Application not sent</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {/* Form fields */}
      <div className="space-y-3 sm:space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <Field
            id="fullName"
            label="Full name"
            error={errors.fullName?.message}
          >
            <Input
              autoComplete="name"
              placeholder="Enter your full name"
              className="h-11 rounded-none border-slate-200 bg-slate-100 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-orange-500 sm:h-12"
              {...field("fullName")}
            />
          </Field>

          <Field
            id="accountNumber"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <Input
              inputMode="numeric"
              autoComplete="off"
              placeholder="Enter account number"
              className="h-11 rounded-none border-slate-200 bg-slate-100 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-orange-500 sm:h-12"
              {...field("accountNumber")}
            />
          </Field>

          <Field
            id="amountRequested"
            label="Amount (PGK)"
            error={errors.amountRequested?.message}
          >
            <Input
              inputMode="decimal"
              placeholder="e.g. 500"
              autoComplete="off"
              className="h-11 rounded-none border-slate-200 bg-slate-100 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-orange-500 sm:h-12"
              {...field("amountRequested")}
            />
          </Field>

          <Field
            id="preferredDuration"
            label="Loan duration"
            optional
            error={errors.preferredDuration?.message}
          >
            <Input
              placeholder="e.g. 14 days"
              autoComplete="off"
              className="h-11 rounded-none border-slate-200 bg-slate-100 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-orange-500 sm:h-12"
              {...field("preferredDuration")}
            />
          </Field>
        </div>

        <Field
          id="notes"
          label="Additional notes"
          optional
          error={errors.notes?.message}
        >
          <Textarea
            rows={3}
            placeholder="Anything else we should know?"
            className="min-h-20 resize-y rounded-lg border-slate-200 bg-slate-100 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-orange-500 sm:min-h-24"
            {...field("notes")}
          />
        </Field>
      </div>

      {/* Consent */}
      <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 sm:mt-5 sm:pt-5">
        <Controller
          control={control}
          name="consent"
          render={({ field: f }) => (
            <div className="flex items-start gap-3">
              <Checkbox
                id="consent"
                checked={f.value}
                onCheckedChange={(v) => f.onChange(v === true)}
                onBlur={f.onBlur}
                aria-invalid={!!errors.consent}
                aria-describedby={errors.consent ? "consent-error" : undefined}
                className="mt-0.5 shrink-0"
              />
              <Label
                htmlFor="consent"
                className="cursor-pointer text-xs font-normal leading-relaxed text-slate-600"
              >
                I authorize CCFLoans to assess the information I&apos;ve
                entered. Submitting doesn&apos;t guarantee approval; I provide
                this voluntarily.
              </Label>
            </div>
          )}
        />

        {errors.consent && (
          <p
            id="consent-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {errors.consent.message}
          </p>
        )}

        <Link
          href="/privacy-policy"
          className="inline-block text-xs font-medium text-slate-600 underline underline-offset-4 transition-colors hover:text-orange-600"
        >
          Read our privacy notice
        </Link>
      </div>

      {/* Submit */}
      <div className="mt-4 space-y-2 sm:mt-5 sm:space-y-3">
        <Button
          variant="slide"
          type="submit"
          size="lg"
          className="w-full cursor-pointer sm:w-auto"
          disabled={isSubmitting || !submissionId}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Sending...
            </>
          ) : (
            <>
              Submit application
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-slate-400 sm:text-xs">
          Your information is handled securely per our privacy notice.
        </p>
      </div>
    </form>
  );
}
