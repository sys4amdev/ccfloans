"use client";

import React, { useState, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, ShieldCheck, ArrowRight } from "lucide-react";
import { submitApplication } from "@/app/actions/apply";
import { Field } from "./application-form";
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
      const result = await submitApplication({ ...values, submissionId });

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
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="w-full min-w-0 space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-semibold tracking-tight text-slate-900">
            Existing client
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Apply for your next loan.
          </p>
        </div>

        <Link
          href="/new-client"
          className="shrink-0 text-sm font-medium text-orange-600 transition-colors hover:text-orange-700"
        >
          New customer?
          <ArrowRight className="ml-1 inline size-3.5" />
        </Link>
      </div>

      {/* Error */}
      {serverError && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Application not sent</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {/* Honeypot */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
      >
        <label htmlFor="hp">Do not fill this in</label>
        <input type="text" tabIndex={-1} autoComplete="off" {...field("hp")} />
      </div>

      {/* Form fields */}
      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">
            Personal and account details
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Enter your details as registered with us.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
          <Field
            id="fullName"
            label="Full name"
            error={errors.fullName?.message}
          >
            <Input
              autoComplete="name"
              placeholder="Enter your full name"
              className="h-11 rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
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
              className="h-11 rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
              {...field("accountNumber")}
            />
          </Field>

          <Field
            id="amountRequested"
            label="Amount requested (PGK)"
            error={errors.amountRequested?.message}
          >
            <Input
              inputMode="decimal"
              placeholder="e.g. 500"
              autoComplete="off"
              className="h-11 rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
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
              className="h-11 rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
              {...field("preferredDuration")}
            />
          </Field>
        </div>
      </div>

      {/* Additional notes */}
      <Field
        id="notes"
        label="Additional notes"
        optional
        error={errors.notes?.message}
      >
        <Textarea
          rows={3}
          placeholder="Tell us anything else you would like us to know..."
          className="min-h-24 resize-y rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
          {...field("notes")}
        />
      </Field>

      {/* Security notice */}
      <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3.5">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-600" />

        <p className="text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-800">
            Your security matters.
          </span>{" "}
          Never enter your PIN, internet banking password, card security code or
          one-time code. We will never ask for these.
        </p>
      </div>

      {/* Consent */}
      <div className="space-y-3 border-t border-slate-200 pt-5">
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
                className="mt-0.5"
              />

              <Label
                htmlFor="consent"
                className="cursor-pointer text-xs font-normal leading-relaxed text-slate-600"
              >
                I authorize CCFLoans to receive and assess the information I
                have entered. I understand that submitting this form does not
                guarantee that my loan will be approved, and I am providing this
                information voluntarily for this purpose.
              </Label>
            </div>
          )}
        />

        {errors.consent && (
          <p
            id="consent-error"
            role="alert"
            className="text-sm text-destructive"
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
      <div className="space-y-3">
        <Button
          variant="slide"
          type="submit"
          size="lg"
          className="h-12 cursor-pointer"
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

        <p className="text-center text-xs text-slate-400">
          Your information will be handled securely in accordance with our
          privacy notice.
        </p>
      </div>
    </form>
  );
}
