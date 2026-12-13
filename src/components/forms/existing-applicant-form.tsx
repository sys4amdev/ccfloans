"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Loader2,
  MoveRight,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { submitExistingApplication } from "@/app/actions/apply";
import { Field } from "./helper-configs";
import {
  existingApplicationSchema,
  verifyClientSchema,
  type existingApplicationFormValues,
  type VerifyClientValues,
} from "@/lib/validations";
import { maskAccountNumber } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const inputCls =
  "h-12 rounded-none border-slate-200 bg-slate-200 shadow-none focus-visible:ring-orange-500";

type VerifyResponse =
  | { status: "verified" }
  | { status: "not_found" }
  | { status: "invalid"; field?: "accountNumber" | "phone"; error?: string }
  | { status: "rate_limited"; retryAfterSeconds?: number }
  | { status: "forbidden" | "unavailable" };

const SecurityNote = () => (
  <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3.5">
    <ShieldCheck className="mt-0.5 size-6 shrink-0 text-slate-900" />
    <p className="text-base sm:text-xl leading-relaxed text-slate-600">
      <span className="font-semibold text-slate-800">
        Your security matters.
      </span>{" "}
      Never enter your PIN, internet banking password, card security code or
      one-time code. We will never ask for these.
    </p>
  </div>
);

// ───────────────────────── Step 1: check the client is registered ─────────────────────────

function VerifyStep({
  notice,
  onVerified,
}: {
  notice: string | null;
  onVerified: (creds: VerifyClientValues) => void;
}) {
  const [notFound, setNotFound] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VerifyClientValues>({
    resolver: zodResolver(verifyClientSchema),
    defaultValues: { accountNumber: "", phone: "" },
    mode: "onTouched",
  });

  function handleRefresh() {
    reset({
      accountNumber: "",
      phone: "",
    });

    setNotFound(false);
    setMessage(null);
  }

  async function onSubmit(values: VerifyClientValues) {
    setNotFound(false);
    setMessage(null);
    try {
      const res = await fetch("/api/verify-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res
        .json()
        .catch(() => null)) as VerifyResponse | null;
      if (!data) {
        setMessage("Something went wrong. Please try again.");
        return;
      }
      switch (data.status) {
        case "verified":
          onVerified(values);
          return;
        case "not_found":
          setNotFound(true);
          return;
        case "invalid":
          if (data.field) {
            setError(data.field, {
              message: data.error ?? "Please check this field",
            });
          } else {
            setMessage(
              data.error ?? "Please check your details and try again.",
            );
          }
          return;
        case "rate_limited": {
          const minutes = Math.max(
            1,
            Math.ceil((data.retryAfterSeconds ?? 60) / 60),
          );
          setMessage(
            `Too many attempts. Please try again in about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
          );
          return;
        }
        case "unavailable":
          setMessage(
            "We can't check your details right now. Please try again in a few minutes.",
          );
          return;
        case "forbidden":
          setMessage(
            "We couldn't process your request. Please refresh the page and try again.",
          );
          return;
        default:
          setMessage("Something went wrong. Please try again.");
      }
    } catch {
      setMessage(
        "Something went wrong. Please check your connection and try again.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {notice && (
        <Alert role="alert">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <div>
        <p className="text-lg sm:text-xl text-slate-900 font-semibold">
          For existing customers, let&apos;s verify your details.
        </p>
        <p className="mt-1 text-xs sm:text-sm leading-snug text-slate-500">
          Please enter the account and phone number registered to your account.
        </p>
      </div>

      {message && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {notFound && (
        <Alert role="alert">
          <AlertTitle className="heading-h2 text-red-600! mb-3">
            We couldn&apos;t match these details
          </AlertTitle>
          <AlertDescription className="space-y-3 text-slate-700 text-base leading-relaxed sm:text-lg">
            <p>
              Please check your account number and phone number and try again.
            </p>
            <p>
              If you haven&apos;t borrowed from us before, please register
              first. If you are already a client and your phone number has
              changed, contact us.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                nativeButton={false}
                variant="secondary"
                render={
                  <Link href="/new-client">Register as a new client</Link>
                }
              />

              <Button
                nativeButton={false}
                variant="link"
                render={<Link href="/contact-us">Contact us</Link>}
              />
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">
          Your account details
        </p>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isSubmitting}
          className="gap-2"
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>

      <div className="space-y-4 rounded-2xl border px-6 py-8">
        <Field
          id="accountNumber"
          label="Account number"
          error={errors.accountNumber?.message}
        >
          <Input
            id="accountNumber"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Account number"
            className={inputCls}
            aria-invalid={!!errors.accountNumber}
            aria-describedby={
              errors.accountNumber ? "accountNumber-error" : undefined
            }
            {...register("accountNumber")}
          />
        </Field>
        <Field id="phone" label="Phone number" error={errors.phone?.message}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="7123 4567"
            className={inputCls}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            {...register("phone")}
          />
        </Field>
      </div>

      <SecurityNote />

      <Button variant="slide" type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Checking...
          </>
        ) : (
          <>
            Check my details
            <MoveRight className="size-4" />
          </>
        )}
      </Button>
    </form>
  );
}

// ───────────────────────── Step 2: the short request form ─────────────────────────

const defaults: existingApplicationFormValues = {
  fullName: "",
  amountRequested: "",
  differentAccount: false,
  notes: "",
  consent: false,
  hp: "",
};

function RequestStep({
  creds,
  submissionId,
  onDone,
  onReverify,
}: {
  creds: VerifyClientValues;
  submissionId: string | null;
  onDone: () => void;
  onReverify: (notice: string | null) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<existingApplicationFormValues>({
    resolver: zodResolver(existingApplicationSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const differentAccount = useWatch({ control, name: "differentAccount" });
  const [amountValue, fullNameValue, differentAccountValue] = useWatch({
    control,
    name: ["amountRequested", "fullName", "differentAccount"],
  });

  const parsedAmount = Number(amountValue);
  const isOverLimit = !Number.isNaN(parsedAmount) && parsedAmount > 500;

  const buildWhatsAppUrl = () => {
    const whatsappNumber = "67579760968";
    const name = fullNameValue?.trim() || "Existing Client";
    const accountNote = differentAccountValue
      ? "\nPayout Account: Requesting a different account"
      : "";

    const message = [
      `Hi Capital Crest Finance, I would like to request a loan over K500.`,
      `Name: ${name}`,
      `Account No: ${creds.accountNumber}`,
      `Phone: ${creds.phone}`,
      `Amount Requested: K${amountValue}${accountNote}`,
    ].join("\n");

    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  };

  const field = (name: "fullName" | "amountRequested" | "notes" | "hp") => ({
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
        accountNumber: creds.accountNumber,
        phone: creds.phone,
        submissionId,
      });
      if (result.ok) {
        onDone();
      } else if (result.reverify) {
        onReverify(result.error);
      } else {
        setServerError(result.error);
      }
    } catch {
      setServerError(
        "Something went wrong. Please check your connection and try again.",
      );
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="relative space-y-6"
    >
      <div className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50/60 p-3.5">
        <p className="flex items-start gap-2 text-sm text-slate-700">
          <UserCheck
            className="mt-0.5 size-4 shrink-0 text-green-600"
            aria-hidden
          />
          <span>
            <span className="font-semibold">Details checked.</span> Account{" "}
            {maskAccountNumber(creds.accountNumber)}.
          </span>
        </p>
        <button
          type="button"
          onClick={() => onReverify(null)}
          className="shrink-0 text-xs font-medium text-orange-600 underline underline-offset-4 hover:text-orange-700"
        >
          Change
        </button>
      </div>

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

      <div className="space-y-4">
        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input
            autoComplete="name"
            placeholder="Enter your full name"
            className={inputCls}
            {...field("fullName")}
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
            className={inputCls}
            {...field("amountRequested")}
          />
        </Field>
        <Label className="text-sm text-slate-500">
          Repayment period is 14 Days & Amount lending is less than K500.
        </Label>
        {isOverLimit && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm sm:text-base text-emerald-900">
            <p className="font-medium">Online requests are capped at K500.</p>
            <p className="mt-1 text-emerald-800">
              Click below to send your K{amountValue} request directly to us on
              WhatsApp:
            </p>
            <a
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Message us on WhatsApp →
            </a>
          </div>
        )}

        <Controller
          control={control}
          name="differentAccount"
          render={({ field: f }) => (
            <div className="flex items-start gap-3">
              <Checkbox
                id="differentAccount"
                checked={f.value}
                onCheckedChange={(v) => f.onChange(v === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="differentAccount"
                className="cursor-pointer text-sm font-normal leading-relaxed text-slate-700"
              >
                I want the money paid into a different bank account
              </Label>
            </div>
          )}
        />

        <Field
          id="notes"
          label={
            differentAccount
              ? "Bank, account name and account number to pay into"
              : "Notes"
          }
          optional={!differentAccount}
          error={errors.notes?.message}
        >
          <>
            <Textarea
              rows={3}
              placeholder={
                differentAccount
                  ? "Bank, name on the account and account number"
                  : "Anything else you would like us to know?"
              }
              className="min-h-24 resize-y rounded-lg border-slate-200 bg-white shadow-none focus-visible:ring-orange-500"
              {...field("notes")}
            />
            {differentAccount && (
              <p className="text-xs text-slate-500">
                For your safety, we will WhatsApp or call your registered phone
                number to confirm before paying into a different account.
              </p>
            )}
          </>
        </Field>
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
                className="cursor-pointer text-base font-normal leading-relaxed text-red-800"
              >
                I authorize CCFLoans to receive and assess the information I
                have entered. I understand that submitting this form does not
                guarantee that my loan will be approved, and I am providing this
                information voluntarily for this purpose. If given loan, I will
                pay in time and if not, legal action can be taken and I agree on
                this.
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
          className="inline-block text-sm font-medium text-slate-600 underline underline-offset-4 transition-colors hover:text-orange-600"
        >
          Read our privacy notice
        </Link>
      </div>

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
              <MoveRight className="size-4" />
            </>
          )}
        </Button>
        <p className="text-center text-xs text-slate-400">
          Your information will be handled securely in accordance with our
          privacy notice.
        </p>
      </div>
      <SecurityNote />
    </form>
  );
}

// ───────────────────────── The whole flow ─────────────────────────

export function ExistingClientForm() {
  const [creds, setCreds] = useState<VerifyClientValues | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  function createSubmissionId() {
    if (typeof crypto !== undefined && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  useEffect(() => {
    const init = () => {
      setSubmissionId(createSubmissionId());
    };
    init();
  }, []);

  function startAnother() {
    setCreds(null);
    setNotice(null);
    setSubmissionId(createSubmissionId());
    setDone(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
        <h2 className="heading-h2">Application received</h2>
        <p className="mt-3 max-w-md text-base sm:text-xl leading-6 text-slate-600">
          Thank you. We will review your request and contact you. Submitting a
          request does not guarantee that a loan will be approved.
        </p>
        <Button variant="outline" onClick={startAnother} className="mt-6">
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {creds ? (
        <RequestStep
          creds={creds}
          submissionId={submissionId}
          onDone={() => {
            setDone(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onReverify={(message) => {
            setNotice(message);
            setCreds(null);
          }}
        />
      ) : (
        <VerifyStep
          notice={notice}
          onVerified={(c) => {
            setNotice(null);
            setCreds(c);
          }}
        />
      )}
    </div>
  );
}
