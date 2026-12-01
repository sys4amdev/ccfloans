"use client";

import React, { useState, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { submitApplication } from "@/app/actions/apply";
import {
  applicationSchema,
  type ApplicationFormValues,
} from "@/lib/validations";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const defaults: ApplicationFormValues = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  branch: "",
  amountRequested: "",
  preferredDuration: "",
  loanPurpose: "",
  notes: "",
  consent: false,
  hp: "",
};

export function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {optional && (
          <span className="font-normal text-muted-foreground"> (optional)</span>
        )}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function ApplicationForm() {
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
  } = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const field = (name: Exclude<keyof ApplicationFormValues, "consent">) => ({
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    ...register(name),
  });

  async function onSubmit(values: ApplicationFormValues) {
    setServerError(null);
    try {
      const result = await submitApplication({ ...values, submissionId });
      if (result.ok) {
        setDone(true);
        window.scrollTo({ top: 0 });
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
        className="space-y-4 rounded-lg border p-6 text-center"
      >
        <CheckCircle2 className="mx-auto size-10 text-green-600" aria-hidden />
        <h2 className="text-xl font-semibold">Application received</h2>
        <p className="text-muted-foreground">
          Thank you. We will review your application and contact you. Submitting
          an application does not guarantee that a loan will be approved.
        </p>
        <Button variant="outline" onClick={startAnother}>
          Submit another application
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="relative space-y-8"
    >
      {serverError && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Application not sent</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <p className="text-sm text-muted-foreground">
        All fields are required unless marked optional.
      </p>

      {/* Honeypot: hidden from people, bots tend to fill it */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
      >
        <label htmlFor="hp">Do not fill this in</label>
        <input type="text" tabIndex={-1} autoComplete="off" {...field("hp")} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap 4 sm:gap-x-12">
        <fieldset className="space-y-4">
          <legend className="mb-2 text-lg font-semibold">About you</legend>
          <Field
            id="fullName"
            label="Full name"
            error={errors.fullName?.message}
          >
            <Input autoComplete="name" {...field("fullName")} />
          </Field>
          <Field id="phone" label="Phone number" error={errors.phone?.message}>
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="7123 4567"
              {...field("phone")}
            />
          </Field>
          <Field
            id="email"
            label="Email address"
            optional
            error={errors.email?.message}
          >
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              {...field("email")}
            />
          </Field>
          <Field
            id="address"
            label="Address or location"
            optional
            error={errors.address?.message}
          >
            <Input autoComplete="street-address" {...field("address")} />
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-lg font-semibold">
            Your bank account
          </legend>
          <p className="text-sm text-muted-foreground">
            Never enter a PIN, internet banking password, card security code or
            one-time code. We will never ask for these.
          </p>
          <Field
            id="bankName"
            label="Bank name"
            error={errors.bankName?.message}
          >
            <Input autoComplete="off" {...field("bankName")} />
          </Field>
          <Field
            id="accountName"
            label="Account name"
            error={errors.accountName?.message}
          >
            <Input autoComplete="off" {...field("accountName")} />
          </Field>
          <Field
            id="accountNumber"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <Input
              inputMode="numeric"
              autoComplete="off"
              {...field("accountNumber")}
            />
          </Field>
          <Field
            id="branch"
            label="Branch"
            optional
            error={errors.branch?.message}
          >
            <Input autoComplete="off" {...field("branch")} />
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-lg font-semibold">
            Your loan request
          </legend>
          <Field
            id="amountRequested"
            label="Amount requested (PGK)"
            error={errors.amountRequested?.message}
          >
            <Input
              inputMode="decimal"
              placeholder="500"
              autoComplete="off"
              {...field("amountRequested")}
            />
          </Field>
          <Field
            id="preferredDuration"
            label="Preferred loan duration"
            optional
            error={errors.preferredDuration?.message}
          >
            <Input
              placeholder="e.g. 14 days"
              autoComplete="off"
              {...field("preferredDuration")}
            />
          </Field>
          <Field
            id="loanPurpose"
            label="Loan purpose"
            optional
            error={errors.loanPurpose?.message}
          >
            <Input autoComplete="off" {...field("loanPurpose")} />
          </Field>
          <Field
            id="notes"
            label="Additional notes"
            optional
            error={errors.notes?.message}
          >
            <Textarea rows={4} {...field("notes")} />
          </Field>
        </fieldset>
      </div>

      <div className="space-y-2">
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
              <Label htmlFor="consent" className="font-normal leading-snug">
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
        <p className="text-sm">
          <a href="#privacy" className="underline">
            Read the privacy notice
          </a>
        </p>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting || !submissionId}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> Sending…
          </>
        ) : (
          "Submit application"
        )}
      </Button>
    </form>
  );
}
