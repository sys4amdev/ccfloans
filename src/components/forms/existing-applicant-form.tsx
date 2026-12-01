"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export type ExistingCustomerValues = {
  fullName: string;
  phone: string;
  amountRequested: string;
  bankName: string;
  consent: boolean;
};

type ExistingCustomerFormProps = {
  onSubmit: (
    values: ExistingCustomerValues,
  ) => Promise<{ ok: boolean; error?: string }>;
};

export function ExistingCustomerForm({ onSubmit }: ExistingCustomerFormProps) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [values, setValues] = useState<ExistingCustomerValues>({
    fullName: "",
    phone: "",
    amountRequested: "",
    bankName: "",
    consent: false,
  });

  function updateField(
    field: keyof ExistingCustomerValues,
    value: string | boolean,
  ) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!values.consent) {
      setError("Please accept the terms and conditions.");
      return;
    }

    setLoading(true);

    try {
      const result = await onSubmit(values);

      if (result.ok) {
        setDone(true);
      } else {
        setError(result.error || "Unable to submit your request.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border p-8 text-center"
      >
        <CheckCircle2 className="mx-auto size-12 text-green-600" />

        <h2 className="text-xl font-semibold">
          Request submitted successfully!
        </h2>

        <p className="text-sm text-muted-foreground">
          Thank you for choosing CCFLoans. We have received your request and
          will contact you shortly.
        </p>

        <Button
          variant="outline"
          onClick={() => {
            setValues({
              fullName: "",
              phone: "",
              amountRequested: "",
              bankName: "",
              consent: false,
            });
            setDone(false);
          }}
        >
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* INTRODUCTION */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Existing Customer Request</h2>

        <p className="text-sm text-muted-foreground">
          Welcome back! Please provide your details below.
        </p>
      </div>

      {/* ERROR */}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Request not submitted</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* PERSONAL DETAILS */}
      <div className="space-y-4">
        <h3 className="font-semibold">Personal Details</h3>

        <div className="space-y-1.5">
          <Label htmlFor="existing-fullName">Full Name</Label>

          <Input
            id="existing-fullName"
            placeholder="Enter your full name"
            autoComplete="name"
            required
            value={values.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="existing-phone">Phone Number</Label>

          <Input
            id="existing-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="e.g. 7123 4567"
            required
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
          />
        </div>
      </div>

      {/* LOAN DETAILS */}
      <div className="space-y-4">
        <h3 className="font-semibold">Loan Details</h3>

        <div className="space-y-1.5">
          <Label htmlFor="existing-amount">Amount Requested (PGK)</Label>

          <Input
            id="existing-amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="e.g. 500.00"
            required
            value={values.amountRequested}
            onChange={(e) => updateField("amountRequested", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="existing-bank">Select Bank</Label>

          <select
            id="existing-bank"
            required
            value={values.bankName}
            onChange={(e) => updateField("bankName", e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="" disabled>
              Choose your bank
            </option>
            <option value="Kina Bank">Kina Bank</option>
            <option value="BSP">BSP Financial Group</option>
            <option value="TISA Bank">TISA Bank</option>
          </select>
        </div>
      </div>

      {/* TERMS AND CONDITIONS */}
      <div className="space-y-4 border-t pt-5">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-destructive">
            <AlertTriangle className="size-5" />
            Important Repayment Notice
          </div>

          <p className="text-sm leading-relaxed">
            I understand that I am responsible for repaying the agreed loan
            amount within the agreed repayment period. Failure to make
            repayments as agreed may result in legal action being taken in
            accordance with the loan agreement and applicable laws.
          </p>
        </div>

        <div className="flex items-start gap-3">
          <Checkbox
            id="existing-consent"
            checked={values.consent}
            onCheckedChange={(checked) =>
              updateField("consent", checked === true)
            }
            disabled={loading}
          />

          <Label
            htmlFor="existing-consent"
            className="text-sm font-normal leading-relaxed cursor-pointer"
          >
            I have read, understood and agree to the terms and conditions and
            repayment obligations stated above.
          </Label>
        </div>
      </div>

      {/* SUBMIT */}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={loading || !values.consent}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Submitting Request...
          </>
        ) : (
          "Submit Request"
        )}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        Your information will be handled in accordance with the CCFLoans privacy
        notice.
      </p>
    </form>
  );
}
