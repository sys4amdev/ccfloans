"use client";

import React, { useState, useEffect, useRef } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import {
  CheckCircle2,
  Loader2,
  Check,
  ChevronDown,
  ShieldCheck,
  Upload,
  FileCheck2,
  FileImage,
  X,
  MoveLeft,
  MoveRight,
} from "lucide-react";
import Link from "next/link";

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

type FieldName = keyof ApplicationFormValues;

const STEPS = [
  { title: "About you", hint: "Who should we contact?" },
  { title: "Your loan", hint: "How much do you need?" },
  { title: "Get paid", hint: "Bank account and ID" },
] as const;

// Every field on each step. Keep in sync with applicationSchema.
const STEP_FIELDS: readonly (readonly FieldName[])[] = [
  ["fullName", "phone", "email", "address"],
  ["amountRequested", "preferredDuration", "loanPurpose", "notes"],
  ["bankName", "accountName", "accountNumber", "branch", "consent"],
];

const inputCls = "h-10 w-full rounded-md border-slate-200 bg-white text-base";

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
  const [idCard, setIdCard] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  const isLast = step === STEPS.length - 1;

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
    trigger,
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

  function scrollToTop() {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function goNext() {
    // Validate only this step's fields ("consent" lives on the last step)
    const ok = await trigger([...STEP_FIELDS[step]]);
    if (!ok) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    scrollToTop();
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 0));
    scrollToTop();
  }

  // If final validation fails on a field from an earlier step, jump there
  function onInvalid(errs: FieldErrors<ApplicationFormValues>) {
    const firstBad = STEP_FIELDS.findIndex((names) =>
      names.some((n) => errs[n]),
    );
    if (firstBad !== -1 && firstBad !== step) {
      setStep(firstBad);
      scrollToTop();
    }
  }

  async function onSubmit(values: ApplicationFormValues) {
    setServerError(null);

    if (!idCard) {
      setFileError("Please upload your ID card before submitting.");
      return;
    }

    try {
      const formData = new FormData();

      Object.entries(values).forEach(([key, value]) => {
        formData.append(key, String(value));
      });

      formData.append("submissionId", submissionId ?? "");
      formData.append("idCard", idCard);

      const result = await submitApplication(formData);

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

  function handleIdUpload(file?: File) {
    setFileError(null);

    if (!file) {
      setIdCard(null);
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];

    if (!allowedTypes.includes(file.type)) {
      setFileError("Please upload a JPG, PNG or PDF file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError("Your ID card must be smaller than 5 MB.");
      return;
    }

    setIdCard(file);
  }

  function startAnother() {
    reset(defaults);
    setIdCard(null);
    setFileError(null);
    setSubmissionId(crypto.randomUUID());
    setServerError(null);
    setStep(0);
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
      onSubmit={(e) => {
        // Enter moves to the next step instead of submitting early
        if (!isLast) {
          e.preventDefault();
          void goNext();
          return;
        }
        void handleSubmit(onSubmit, onInvalid)(e);
      }}
      noValidate
      className="relative w-full min-w-0 space-y-6"
    >
      <div ref={topRef} className="scroll-mt-4" />

      {/* Header + progress */}
      <header className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-slate-900">
              Apply for a loan
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              3 short steps. Takes about 2 minutes.
            </p>
          </div>
          <Link
            href="/existing-client"
            className="shrink-0 pt-1 text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            <MoveLeft />
            Existing client?
          </Link>
        </div>

        <ol className="grid grid-cols-3 gap-2" aria-label="Progress">
          {STEPS.map((s, i) => {
            const complete = i < step;
            const current = i === step;
            return (
              <li
                key={s.title}
                aria-current={current ? "step" : undefined}
                className="min-w-0"
              >
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    complete || current ? "bg-orange-600" : "bg-slate-200"
                  }`}
                />
                <div className="mt-2 flex items-center gap-1.5">
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      complete
                        ? "bg-orange-600 text-white"
                        : current
                          ? "bg-orange-100 text-orange-700"
                          : "bg-slate-100 text-slate-900"
                    }`}
                  >
                    {complete ? <Check className="size-3" /> : i + 1}
                  </span>
                  <span
                    className={`truncate text-xs font-medium ${
                      current ? "text-slate-900" : "text-slate-500"
                    }`}
                  >
                    {s.title}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </header>

      {/* Server error */}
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

      <p aria-live="polite" className="text-base font-semibold text-slate-900">
        {STEPS[step].hint}
      </p>

      {/* ───────── Step 1: About you ───────── */}
      {step === 0 && (
        <section className="space-y-4">
          <div className="flex flex-col items-center justify-center gap-8">
            <Field
              id="fullName"
              label="Full name"
              error={errors.fullName?.message}
            >
              <Input
                autoComplete="name"
                placeholder="Your full name"
                className={inputCls}
                {...field("fullName")}
              />
            </Field>

            <Field
              id="phone"
              label="Phone number"
              error={errors.phone?.message}
            >
              <Input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="7123 4567"
                className={inputCls}
                {...field("phone")}
              />
            </Field>
          </div>

          <Field id="email" label="Email" error={errors.email?.message}>
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              className={inputCls}
              {...field("email")}
            />
          </Field>
          <Field
            id="address"
            label="Address or location"
            error={errors.address?.message}
          >
            <Input
              autoComplete="street-address"
              placeholder="Where do you live?"
              className={inputCls}
              {...field("address")}
            />
          </Field>
        </section>
      )}

      {/* ───────── Step 2: Your loan ───────── */}
      {step === 1 && (
        <section className="space-y-4">
          <Field
            id="amountRequested"
            label="Amount you need (PGK)"
            error={errors.amountRequested?.message}
          >
            <Input
              inputMode="decimal"
              placeholder="e.g. 500"
              autoComplete="off"
              className={inputCls}
              {...field("amountRequested")}
            />
          </Field>

          <Field
            id="preferredDuration"
            label="How long to repay?"
            optional
            error={errors.preferredDuration?.message}
          >
            <Input
              placeholder="e.g. 14 days"
              autoComplete="off"
              className={inputCls}
              {...field("preferredDuration")}
            />
          </Field>

          <Field
            id="loanPurpose"
            label="What is it for?"
            optional
            error={errors.loanPurpose?.message}
          >
            <Input
              placeholder="e.g. school fees"
              autoComplete="off"
              className={inputCls}
              {...field("loanPurpose")}
            />
          </Field>

          <details
            className="group rounded-lg border border-slate-200 bg-slate-50/60"
            open={!!errors.notes}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-slate-700">
              Add a note (optional)
              <ChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="px-4 pb-4">
              <Field
                id="notes"
                label="Note"
                optional
                error={errors.notes?.message}
              >
                <Textarea
                  rows={3}
                  placeholder="Anything else we should know?"
                  className="resize-y rounded-lg border-slate-200 bg-white text-base"
                  {...field("notes")}
                />
              </Field>
            </div>
          </details>
        </section>
      )}

      {/* ───────── Step 3: Get paid ───────── */}
      {step === 2 && (
        <section className="space-y-6">
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-slate-900">
              Where should we send the money?
            </h4>

            <Field id="bankName" label="Bank" error={errors.bankName?.message}>
              <Input
                placeholder="Bank name"
                autoComplete="off"
                className={inputCls}
                {...field("bankName")}
              />
            </Field>

            <Field
              id="accountName"
              label="Name on account"
              error={errors.accountName?.message}
            >
              <Input
                placeholder="As shown on your bank card"
                autoComplete="off"
                className={inputCls}
                {...field("accountName")}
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
                placeholder="Account number"
                className={inputCls}
                {...field("accountNumber")}
              />
            </Field>

            <details
              className="group rounded-lg border border-slate-200 bg-slate-50/60"
              open={!!errors.branch}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-slate-700">
                Add bank branch (optional)
                <ChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-4">
                <Field
                  id="branch"
                  label="Branch"
                  optional
                  error={errors.branch?.message}
                >
                  <Input
                    placeholder="Branch name"
                    autoComplete="off"
                    className={inputCls}
                    {...field("branch")}
                  />
                </Field>
              </div>
            </details>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              Never share your PIN, banking password, card code or one-time
              password.
            </p>
          </div>

          {/* ID upload */}
          <div className="space-y-3 border-t border-slate-200 pt-6">
            <h4 className="text-sm font-semibold text-slate-900">
              Upload your ID
            </h4>

            {!idCard ? (
              <label
                htmlFor="idCard"
                className="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 transition-colors focus-within:ring-2 focus-within:ring-orange-500 hover:border-orange-400 hover:bg-orange-50/40"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                  <Upload className="size-5 text-orange-600" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-800">
                    Tap to choose a file
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Photo or PDF of a valid ID, up to 5 MB
                  </span>
                </span>
                <input
                  id="idCard"
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  className="sr-only"
                  onChange={(e) => handleIdUpload(e.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50/50 p-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white">
                  {idCard.type === "application/pdf" ? (
                    <FileCheck2 className="size-5 text-green-600" />
                  ) : (
                    <FileImage className="size-5 text-green-600" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {idCard.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {(idCard.size / 1024 / 1024).toFixed(2)} MB, ready to send
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIdCard(null);
                    setFileError(null);
                  }}
                  aria-label="Remove uploaded ID"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {fileError && (
              <p role="alert" className="text-sm text-destructive">
                {fileError}
              </p>
            )}
          </div>

          {/* Consent */}
          <div className="space-y-3 border-t border-slate-200 pt-6">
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
                    aria-describedby={
                      errors.consent ? "consent-error" : undefined
                    }
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="consent"
                    className="cursor-pointer text-sm font-normal leading-relaxed text-slate-700"
                  >
                    I allow CCFLoans to review my details. I understand this
                    does not guarantee approval.{" "}
                    <a
                      href="#privacy"
                      className="font-medium underline underline-offset-4 hover:text-orange-600"
                    >
                      Privacy notice
                    </a>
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
          </div>
        </section>
      )}

      {/* ───────── Navigation ───────── */}
      <div className="sticky bottom-0 -mx-1 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-1 py-4 backdrop-blur">
        {step > 0 && (
          <Button
            type="button"
            variant="link"
            size="lg"
            onClick={goBack}
            disabled={isSubmitting}
            className="h-12 cursor-pointer px-4"
          >
            <MoveLeft className="size-4" />
            Back
          </Button>
        )}

        {!isLast ? (
          <Button
            variant="slide"
            type="button"
            size="lg"
            onClick={goNext}
            className="py-5 cursor-pointer"
          >
            Continue
            <MoveRight className="size-4" />
          </Button>
        ) : (
          <Button
            variant="slide"
            type="submit"
            size="lg"
            disabled={isSubmitting || !submissionId}
            className="py-5 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Sending...
              </>
            ) : (
              "Send application"
            )}
          </Button>
        )}
      </div>

      <p className="text-center text-xs text-slate-400">
        Your details are handled securely.
      </p>
    </form>
  );
}
