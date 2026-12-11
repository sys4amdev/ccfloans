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
import { Field } from "@/components/forms/helper-configs";

import { MAX_FILE_BYTES } from "@/lib/files";
import Link from "next/link";

const defaults: ApplicationFormValues = {
  fullName: "",
  phone: "",
  email: "",
  occupation: "",
  company: "",
  location: "",
  address: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  branch: "",
  amountRequested: "",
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
  ["amountRequested", "loanPurpose", "notes"],
  ["bankName", "accountName", "accountNumber", "branch", "consent"],
];

const inputCls =
  "h-12 w-full rounded-none border-slate-200 bg-slate-100 shadow-md text-base";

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

    if (file.size > MAX_FILE_BYTES) {
      setFileError("Your ID card must be smaller than 4 MB.");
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
        <p className="text-muted-foreground text-lg sm:text-xl">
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
      className="relative w-full min-w-0 space-y-5 sm:space-y-6"
    >
      <div ref={topRef} className="scroll-mt-16" />

      {/* Header + progress */}
      <header className="space-y-3 sm:space-y-4">
        <ol className="grid grid-cols-3 gap-1.5 sm:gap-2" aria-label="Progress">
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
                    complete || current ? "bg-emerald-800" : "bg-slate-200"
                  }`}
                />
                <div className="mt-1.5 flex items-center gap-1.5 sm:mt-2">
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      complete
                        ? "bg-emerald-600 text-white"
                        : current
                          ? "bg-orange-100 text-orange-700"
                          : "bg-slate-100 text-slate-900"
                    }`}
                  >
                    {complete ? <Check className="size-3" /> : i + 1}
                  </span>
                  <span
                    className={`truncate text-[11px] font-medium sm:text-xs ${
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

      <p className="text-sm font-semibold text-slate-500">{STEPS[step].hint}</p>

      {/* ───────── Step 1: About you ───────── */}
      {step === 0 && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            {/* Personal Information */}
            <div className="space-y-4">
              <Field
                id="fullName"
                label="Full name"
                error={errors.fullName?.message}
              >
                <Input
                  autoComplete="name"
                  placeholder="Your full name"
                  {...field("fullName")}
                  className={`${inputCls} h-12 rounded-none uppercase`}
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
            </div>

            {/* Employment Information */}
            <div className="space-y-4">
              <Field
                id="occupation"
                label="Occupation"
                error={errors.occupation?.message}
              >
                <Input
                  autoComplete="occupation"
                  placeholder="e.g. Teacher, Business Analyst, Security"
                  className={inputCls}
                  {...field("occupation")}
                />
              </Field>

              <Field
                id="company"
                label="Company"
                error={errors.company?.message}
              >
                <Input
                  autoComplete="organization"
                  placeholder="e.g. BSP, Department of Finance"
                  className={inputCls}
                  {...field("company")}
                />
              </Field>

              <Field
                id="location"
                label="Workplace Location"
                error={errors.location?.message}
              >
                <Input
                  autoComplete="work"
                  placeholder="e.g. Brian Bell Vision City"
                  className={inputCls}
                  {...field("location")}
                />
              </Field>
            </div>
          </div>
        </section>
      )}

      {/* ───────── Step 2: Your loan ───────── */}
      {step === 1 && (
        <section className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex flex-col gap-4">
              <Field
                id="amountRequested"
                label="Amount (PGK)"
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

              <Label className="text-sm text-slate-500">
                Repayment period is 14 Days. For new customers amount lending is
                less than K500.
              </Label>

              <Field
                id="loanPurpose"
                label="Reason for loan?"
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
                  <Field id="notes" label="" error={errors.notes?.message}>
                    <Textarea
                      rows={3}
                      placeholder="Anything else we should know?"
                      className="min-h-20 resize-y rounded-lg border-slate-200 bg-white text-base sm:min-h-24"
                      {...field("notes")}
                    />
                  </Field>
                </div>
              </details>
            </div>
            <div className=""></div>
          </div>
        </section>
      )}

      {/* ───────── Step 3: Get paid ───────── */}
      {step === 2 && (
        <section className="space-y-5 sm:space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-12">
            <div className="flex flex-col gap-4">
              <Field
                id="bankName"
                label="Bank"
                error={errors.bankName?.message}
              >
                <Input
                  placeholder="Bank name"
                  autoComplete="off"
                  className={`${inputCls} uppercase`}
                  {...field("bankName")}
                />
              </Field>

              <Field
                id="accountName"
                label="Account name"
                error={errors.accountName?.message}
              >
                <Input
                  placeholder="As shown on your bank card"
                  autoComplete="off"
                  className={`${inputCls} uppercase`}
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

              <Field id="branch" label="Branch" error={errors.branch?.message}>
                <Input
                  placeholder="Branch name"
                  autoComplete="off"
                  className={inputCls}
                  {...field("branch")}
                />
              </Field>

              <p className="flex items-start gap-2 text-sm leading-relaxed text-slate-500 sm:text-base">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                Never share your PIN, banking password, card code or one-time
                password.
              </p>
            </div>

            <div className="">
              {/* ID upload */}
              <div className="space-y-3 border-t border-slate-200 pt-5 sm:pt-6">
                <h4 className="text-base sm:text-xl font-extralight text-slate-800">
                  Upload your Work ID
                </h4>

                {!idCard ? (
                  <label
                    htmlFor="idCard"
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 transition-colors focus-within:ring-2 focus-within:ring-orange-500 hover:border-orange-400 hover:bg-orange-50/40 sm:gap-4 sm:p-4"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm sm:size-12">
                      <Upload className="size-4 text-orange-600 sm:size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-800">
                        Tap to choose a file
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-500 sm:text-xs">
                        Photo or PDF of a valid ID, up to 4 MB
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
                  <div className="flex items-center gap-2.5 rounded-xl border border-green-200 bg-green-50/50 p-3 sm:gap-3 sm:p-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white sm:size-10">
                      {idCard.type === "application/pdf" ? (
                        <FileCheck2 className="size-4 text-green-600 sm:size-5" />
                      ) : (
                        <FileImage className="size-4 text-green-600 sm:size-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {idCard.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                        {(idCard.size / 1024 / 1024).toFixed(2)} MB, ready to
                        send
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
                  <p
                    role="alert"
                    className="text-xs text-destructive sm:text-sm"
                  >
                    {fileError}
                  </p>
                )}
              </div>

              {/* Consent */}
              <div className="space-y-3 border-t border-slate-200 pt-5 sm:pt-6">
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
                        className="mt-0.5 shrink-0"
                      />
                      <Label
                        htmlFor="consent"
                        className="cursor-pointer flex flex-col gap-4 items-center text-xs font-normal leading-relaxed text-slate-700 sm:text-sm"
                      >
                        I allow CCFLoans to review my details. I understand this
                        does not guarantee approval.{" "}
                        <Link
                          href="/privacy-policy"
                          className="font-medium underline underline-offset-4 hover:text-orange-600"
                        >
                          Privacy Policy
                        </Link>
                      </Label>
                    </div>
                  )}
                />
                {errors.consent && (
                  <p
                    id="consent-error"
                    role="alert"
                    className="text-xs text-destructive sm:text-sm"
                  >
                    {errors.consent.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ───────── Navigation ───────── */}
      <div className="sticky bottom-0 -mx-4 flex items-center gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-1 sm:gap-3 sm:px-1 sm:py-4">
        {step > 0 && (
          <Button
            type="button"
            variant="link"
            size="lg"
            onClick={goBack}
            disabled={isSubmitting}
            className="h-11 shrink-0 cursor-pointer px-3 sm:h-12 sm:px-4"
          >
            <MoveLeft className="size-4" />
            Back
          </Button>
        )}

        {!isLast ? (
          <Button variant="slide" type="button" size="lg" onClick={goNext}>
            Continue
            <MoveRight className="size-4" />
          </Button>
        ) : (
          <Button
            variant="slide"
            type="submit"
            size="lg"
            disabled={isSubmitting || !submissionId}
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

      <p className="text-start text-sm/snug text-slate-600">
        Your details are handled securely.
      </p>
    </form>
  );
}
