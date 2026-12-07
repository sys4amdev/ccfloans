// src/components/email-section.tsx

import Link from "next/link";
import type { loans } from "@/lib/db/schema";
import { getEmailFacts } from "@/lib/email-builder";
import { formatDate, formatKina } from "@/lib/utils";
import { EmailHistory } from "@/components/email-history";
import { SendEmailDialog } from "@/components/send-email-dialog";
import { ArrowUpRight, Mail } from "lucide-react";

type Loan = typeof loans.$inferSelect;

export async function EmailSection({ loan }: { loan: Loan }) {
  const f = await getEmailFacts(loan);
  const email = f.client?.email?.trim() ?? "";

  const payments = [...f.repayments].reverse().map((r) => ({
    id: r.id,
    label: `${formatKina(r.amount)} · ${formatDate(r.transactionDate)} · ${r.paymentMethod}`,
  }));

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Emails</h2>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-3 sm:p-5">
        {!email ? (
          <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4 sm:flex-row sm:items-center">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background">
              <Mail className="size-5 text-muted-foreground" aria-hidden />
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">No email address available</p>
              <p className="text-sm text-muted-foreground">
                Add an email address to this client profile before sending
                emails.
              </p>
              <Link
                href={`/en/clients/${loan.clientId}`}
                className="inline-flex items-center gap-1 pt-1 text-sm font-medium underline underline-offset-4"
              >
                Update client details
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        ) : f.available.length === 0 ? (
          <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background">
              <Mail className="size-5 text-muted-foreground" aria-hidden />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">No emails available</p>
              <p className="text-sm text-muted-foreground">
                No emails are available for this loan right now.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 sm:p-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-background">
                <Mail className="size-4 text-muted-foreground" aria-hidden />
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium">Email recipient</p>
                <p className="break-all text-sm font-medium">{email}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  You preview and send each email yourself. Nothing is sent
                  automatically.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Choose an email to preview and send.
              </p>
              <SendEmailDialog
                loanId={loan.id}
                available={f.available}
                payments={payments}
              />
            </div>
          </div>
        )}

        <div className="border-t pt-4">
          <EmailHistory loanId={loan.id} />
        </div>
      </div>
    </section>
  );
}
