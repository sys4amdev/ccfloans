// src/components/send-email-dialog.tsx

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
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
          <Button>
            <Mail aria-hidden /> Send Email
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Send Email</DialogTitle>
          <DialogDescription>
            Choose an email, check the preview and the recipient, then confirm.
            Nothing is sent until you press Send.
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div role="status" className="space-y-4 text-center">
            <CheckCircle2
              className="mx-auto size-10 text-green-600"
              aria-hidden
            />
            <h3 className="text-lg font-semibold">Email sent</h3>
            <p className="text-muted-foreground">
              The email service accepted the message for delivery to{" "}
              {sent.recipient}. It is listed in the email history.
            </p>
            {sent.warning && (
              <Alert role="alert">
                <AlertDescription>{sent.warning}</AlertDescription>
              </Alert>
            )}
            <Button onClick={() => setOpen(false)}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email-type">Email</Label>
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

            {loading && (
              <p
                className="flex items-center gap-2 text-muted-foreground"
                role="status"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading
                preview…
              </p>
            )}

            {current && !current.ok && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{current.error}</AlertDescription>
              </Alert>
            )}

            {preview && (
              <div className="space-y-3">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">To</dt>
                  <dd className="break-all font-medium">
                    {preview.clientName} &lt;{preview.recipient}&gt;
                  </dd>
                  <dt className="text-muted-foreground">Subject</dt>
                  <dd className="font-medium">{preview.subject}</dd>
                </dl>
                {preview.lastSent && (
                  <p className="text-sm text-muted-foreground">
                    This exact email was already sent on {preview.lastSent}. You
                    will be asked to confirm if you send it again.
                  </p>
                )}
                <iframe
                  title="Email preview"
                  sandbox=""
                  srcDoc={preview.html}
                  className="h-96 w-full rounded-lg border bg-white"
                />
                <ConfirmCheckbox
                  id="email-confirmed"
                  checked={confirmed}
                  onChange={setConfirmed}
                >
                  I have checked the recipient and the email above, and I want
                  to send it now.
                </ConfirmCheckbox>
              </div>
            )}

            {duplicate && (
              <Alert role="alert">
                <AlertTitle>Already sent</AlertTitle>
                <AlertDescription className="space-y-3">
                  <p>{duplicate}</p>
                  <Button
                    size="sm"
                    onClick={() => doSend(true)}
                    disabled={sending}
                  >
                    Send again anyway
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive" role="alert">
                <AlertTitle>Email not sent</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button
              className="w-full"
              disabled={sending || !preview || !confirmed}
              onClick={() => doSend(false)}
            >
              {sending ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> Sending…
                </>
              ) : error ? (
                "Try again"
              ) : (
                "Send Email"
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
