// src/components/send-email-dialog.tsx

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import {
  previewEmail,
  sendLoanEmail,
  type PreviewResult,
  type SendResult,
} from "@/app/actions/emails";
import type { EmailType } from "@/lib/email-templates";
import { ConfirmCheckbox } from "@/components/loan-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Payment = { id: string; label: string };

export function SendEmailDialog({
  loanId,
  available,
  payments,
}: {
  loanId: string;
  available: EmailType[];
  payments: Payment[]; // newest first
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<EmailType | "">("");
  const [transactionId, setTransactionId] = useState("");
  const [loaded, setLoaded] = useState<{
    key: string;
    result: PreviewResult;
  } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [sent, setSent] = useState<{
    recipient: string;
    warning?: string;
  } | null>(null);

  const key = `${type}|${transactionId}`;
  const current = loaded && loaded.key === key ? loaded.result : null;
  const loading = open && type !== "" && current === null;
  const preview = current?.ok ? current : null;

  // Load the preview whenever the choice changes
  useEffect(() => {
    if (!open || !type) return;
    let cancelled = false;
    previewEmail(loanId, { type, transactionId })
      .then((result) => {
        if (!cancelled) setLoaded({ key, result });
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({
            key,
            result: {
              ok: false,
              error: "Could not load the preview. Please try again.",
            },
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, type, transactionId, loanId, key]);

  function clearMessages() {
    setConfirmed(false);
    setError(null);
    setDuplicate(null);
  }

  function onOpenChange(next: boolean) {
    if (next) {
      setType("");
      setTransactionId("");
      setLoaded(null);
      setSent(null);
      setAttemptId(crypto.randomUUID());
      clearMessages();
    }
    setOpen(next);
  }

  function changeType(value: string | null) {
    setType(value as EmailType);
    setTransactionId(
      value === "Repayment Receipt" ? (payments[0]?.id ?? "") : "",
    );
    clearMessages();
  }

  async function doSend(allowResend: boolean) {
    if (!type) return;
    // A deliberate second send gets a new attempt ID. A retry keeps the same one.
    const id = allowResend ? crypto.randomUUID() : attemptId;
    if (allowResend) setAttemptId(id);
    setSending(true);
    setError(null);
    setDuplicate(null);
    try {
      const r: SendResult = await sendLoanEmail(loanId, {
        type,
        transactionId,
        attemptId: id,
        allowResend,
        confirmed,
      });
      if (r.ok) {
        setSent({ recipient: r.recipient, warning: r.warning });
        router.refresh();
      } else if (r.duplicate) {
        setDuplicate(r.error);
      } else {
        setError(r.error);
      }
    } catch {
      setError(
        "Something went wrong. Check the email history before trying again, so the email is not sent twice.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button className="w-full sm:w-auto">
            <Mail aria-hidden />
            Send Email
          </Button>
        }
      />

      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-xl p-0 sm:w-full">
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-2 border-b px-4 py-4 text-left sm:px-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary/10">
            <Mail className="size-5 text-primary" aria-hidden />
          </div>

          <DialogTitle className="text-lg font-semibold">
            Send Email
          </DialogTitle>

          <DialogDescription className="text-sm leading-relaxed">
            Choose an email, check the preview and the recipient, then confirm.
            Nothing is sent until you press Send.
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {sent ? (
            <div role="status" className="space-y-5 py-4 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-green-500/10">
                <CheckCircle2 className="size-7 text-green-600" aria-hidden />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Email sent</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  The email service accepted the message for delivery to{" "}
                  <strong className="break-all text-foreground">
                    {sent.recipient}
                  </strong>
                  . It is listed in the email history.
                </p>
              </div>

              {sent.warning && (
                <Alert role="alert" className="text-left">
                  <AlertDescription>{sent.warning}</AlertDescription>
                </Alert>
              )}

              <Button onClick={() => setOpen(false)} className="w-full">
                Close
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Step 1: Email selection */}
              <section className="space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Email Details</p>
                  <p className="text-xs text-muted-foreground">
                    Select the message you want to send.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email-type">Email Template</Label>
                  <Select value={type} onValueChange={changeType}>
                    <SelectTrigger id="email-type" className="w-full">
                      <SelectValue placeholder="Select an email" />
                    </SelectTrigger>
                    <SelectContent>
                      {available.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {type === "Repayment Receipt" && payments.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="email-payment">Payment</Label>
                    <Select
                      value={transactionId}
                      onValueChange={(v) => {
                        setTransactionId(v ?? "");
                        clearMessages();
                      }}
                    >
                      <SelectTrigger id="email-payment" className="w-full">
                        <SelectValue placeholder="Select a payment" />
                      </SelectTrigger>
                      <SelectContent>
                        {payments.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </section>

              {/* Loading */}
              {loading && (
                <div
                  className="flex items-center gap-3 rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground"
                  role="status"
                >
                  <Loader2
                    className="size-5 shrink-0 animate-spin"
                    aria-hidden
                  />
                  Loading email preview…
                </div>
              )}

              {/* Preview errors */}
              {current && !current.ok && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{current.error}</AlertDescription>
                </Alert>
              )}

              {/* Step 2: Preview */}
              {preview && (
                <section className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">Review Email</p>
                    <p className="text-xs text-muted-foreground">
                      Check the recipient and message before sending.
                    </p>
                  </div>

                  {/* Recipient information */}
                  <div className="space-y-3 rounded-lg border bg-muted/20 p-3 sm:p-4">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        TO
                      </p>
                      <p className="break-all text-sm font-medium">
                        {preview.clientName} &lt;{preview.recipient}&gt;
                      </p>
                    </div>

                    <div className="border-t pt-3">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">
                        SUBJECT
                      </p>
                      <p className="text-sm font-medium">{preview.subject}</p>
                    </div>
                  </div>

                  {/* Duplicate-send information */}
                  {preview.lastSent && (
                    <Alert role="alert">
                      <AlertTitle>Previously sent</AlertTitle>
                      <AlertDescription>
                        This exact email was already sent on {preview.lastSent}.
                        You will be asked to confirm if you send it again.
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Email HTML preview */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">Message Preview</p>
                      <span className="text-xs text-muted-foreground">
                        Email content
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-lg border bg-white">
                      <iframe
                        title="Email preview"
                        sandbox=""
                        srcDoc={preview.html}
                        className="h-[min(65vh,28rem)] min-h-80 w-full bg-white"
                      />
                    </div>
                  </div>

                  {/* Step 3: Confirmation */}
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 sm:p-4">
                    <div className="mb-3 space-y-1">
                      <p className="text-sm font-semibold">
                        Final Confirmation
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Make sure the recipient and email content are correct.
                      </p>
                    </div>

                    <ConfirmCheckbox
                      id="email-confirmed"
                      checked={confirmed}
                      onChange={setConfirmed}
                    >
                      I have checked the recipient and the email above, and I
                      want to send it now.
                    </ConfirmCheckbox>
                  </div>
                </section>
              )}

              {/* Duplicate-send action */}
              {duplicate && (
                <Alert role="alert">
                  <AlertTitle>Already sent</AlertTitle>
                  <AlertDescription className="space-y-3">
                    <p>{duplicate}</p>
                    <Button
                      size="sm"
                      className="w-full sm:w-auto"
                      onClick={() => doSend(true)}
                      disabled={sending}
                    >
                      Send again anyway
                    </Button>
                  </AlertDescription>
                </Alert>
              )}

              {/* Sending error */}
              {error && (
                <Alert variant="destructive" role="alert">
                  <AlertTitle>Email not sent</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Send action */}
              <div className="border-t pt-4">
                <Button
                  className="w-full"
                  disabled={sending || !preview || !confirmed}
                  onClick={() => doSend(false)}
                >
                  {sending ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden />
                      Sending…
                    </>
                  ) : error ? (
                    "Try again"
                  ) : (
                    <>
                      <Send aria-hidden />
                      Send Email
                    </>
                  )}
                </Button>

                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Nothing is sent until you confirm and press Send Email.
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
