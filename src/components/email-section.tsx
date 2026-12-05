// src/components/email-section.tsx

import Link from "next/link";
import type { loans } from "@/lib/db/schema";
import { getEmailFacts } from "@/lib/email-builder";
import { formatDate, formatKina } from "@/lib/utils";
import { EmailHistory } from "@/components/email-history";
import { SendEmailDialog } from "@/components/send-email-dialog";

type Loan = typeof loans.$inferSelect;

export async function EmailSection({ loan }: { loan: Loan }) {
  const f = await getEmailFacts(loan);
  const email = f.client?.email?.trim() ?? "";

  const payments = [...f.repayments].reverse().map((r) => ({
    id: r.id,
    label: `${formatKina(r.amount)} · ${formatDate(r.transactionDate)} · ${r.paymentMethod}`,
  }));

  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Emails</h2>
      <div className="space-y-3 rounded-lg border p-4">
        {!email ? (
          <p>
            This client has no email address.{" "}
            <Link href={`/en/clients/${loan.clientId}`} className="underline">
              Add one on the client page
            </Link>{" "}
            to send emails.
          </p>
        ) : f.available.length === 0 ? (
          <p className="text-muted-foreground">
            No emails are available for this loan right now.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Emails are sent to <strong className="break-all">{email}</strong>.
              You preview and send each one yourself. Nothing is sent
              automatically.
            </p>
            <SendEmailDialog
              loanId={loan.id}
              available={f.available}
              payments={payments}
            />
          </>
        )}
        <EmailHistory loanId={loan.id} />
      </div>
    </section>
  );
}
