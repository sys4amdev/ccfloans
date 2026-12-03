// src/lib/email-templates.ts

import {
  daysBetween,
  isPositiveAmount,
  type LoanStatus,
} from "@/lib/calculations";
import { formatDate, formatKina } from "@/lib/utils";

export const emailTypes = [
  "Loan Confirmation",
  "Due Date Reminder",
  "Overdue Reminder",
  "Carry-forward Proposal",
  "Carry-forward Confirmation",
  "Repayment Receipt",
  "Loan Completion Notification",
] as const;
export type EmailType = (typeof emailTypes)[number];

export type EmailFacts = {
  status: LoanStatus;
  dueAt: string;
  approvalConfirmed: boolean;
  isCarryForwardCycle: boolean;
  balance: string;
  repaymentCount: number;
  proposalPending: boolean;
  today: string;
};

/** Which emails make sense for a loan right now. */
export function availableEmailTypes(f: EmailFacts): EmailType[] {
  const out: EmailType[] = [];
  const open = f.status === "Active" || f.status === "Overdue";
  const owes = isPositiveAmount(f.balance);
  const daysToDue = daysBetween(f.today, f.dueAt);

  if (
    f.approvalConfirmed &&
    (open || f.status === "Paid" || f.status === "RolledOver")
  ) {
    out.push("Loan Confirmation");
  }
  if (open && owes && daysToDue >= 0) out.push("Due Date Reminder");
  if (open && owes && daysToDue < 0) out.push("Overdue Reminder");
  if (open && f.proposalPending) out.push("Carry-forward Proposal");
  if (
    f.isCarryForwardCycle &&
    f.approvalConfirmed &&
    f.status !== "Cancelled" &&
    f.status !== "Draft"
  ) {
    out.push("Carry-forward Confirmation");
  }
  if (f.repaymentCount > 0) out.push("Repayment Receipt");
  if (f.status === "Paid") out.push("Loan Completion Notification");
  return out;
}

export type EmailContext = {
  type: EmailType;
  clientName: string;
  loanRef: string;
  principal: string;
  interestRate: string;
  interestAmount: string;
  totalDue: string;
  issuedAt: string;
  dueAt: string;
  repaid: string;
  balance: string;
  previousLoanRef: string | null;
  proposal: {
    carriedAmount: string;
    interestRate: string;
    interestAmount: string;
    totalDue: string;
    dueAt: string;
  } | null;
  payment: {
    amount: string;
    date: string;
    method: string;
    reference: string | null;
    balanceAfter: string;
  } | null;
  agreement: { method: string | null; agreedOn: string | null } | null;
  completedOn: string | null;
};

export type BuiltEmail = { subject: string; html: string; text: string };

type Row = [label: string, value: string];
type Body = {
  subject: string;
  heading: string;
  intro: string[];
  rows: Row[];
  closing: string[];
};

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const when = (cond: unknown, label: string, value: string): Row[] =>
  cond ? [[label, value]] : [];

function render(clientName: string, b: Body): BuiltEmail {
  const p = (s: string) =>
    `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;">${esc(s)}</p>`;
  const rowsHtml = b.rows
    .map(
      ([l, v]) =>
        `<tr><td style="padding:8px 12px 8px 0;width:45%;vertical-align:top;color:#52525b;font-size:14px;">${esc(l)}</td><td style="padding:8px 0;font-size:14px;font-weight:600;">${esc(v)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:16px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:8px;">
<tr><td style="padding:20px 24px;border-bottom:1px solid #e4e4e7;"><div style="font-size:14px;color:#52525b;">CCFLoans</div><h1 style="margin:4px 0 0;font-size:20px;">${esc(b.heading)}</h1></td></tr>
<tr><td style="padding:20px 24px;">${p(`Dear ${clientName},`)}${b.intro.map((s) => p(s)).join("")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;">${rowsHtml}</table>${b.closing.map((s) => p(s)).join("")}<p style="margin:0;font-size:15px;">Kind regards,<br>CCFLoans</p></td></tr>
</table></body></html>`;

  const text = [
    `Dear ${clientName},`,
    "",
    ...b.intro.flatMap((s) => [s, ""]),
    ...b.rows.map(([l, v]) => `${l}: ${v}`),
    "",
    ...b.closing.flatMap((s) => [s, ""]),
    "Kind regards,",
    "CCFLoans",
  ].join("\n");

  return { subject: b.subject, html, text };
}

/**
 * Wording rules (spec 16): polite and plain. No threats, no mention of penalties,
 * no extra interest, and nothing that treats a proposal as agreed.
 */
export function buildEmail(c: EmailContext): BuiltEmail {
  const K = formatKina;
  const D = formatDate;
  const ref = c.loanRef;

  switch (c.type) {
    case "Loan Confirmation":
      return render(c.clientName, {
        subject: `Your CCFLoans loan ${ref}: loan details`,
        heading: "Your loan details",
        intro: [
          "Thank you for choosing CCFLoans. This email confirms the details of your loan, for your records.",
        ],
        rows: [
          ["Loan reference", ref],
          ...when(
            c.previousLoanRef,
            "Carried forward from loan",
            c.previousLoanRef ?? "",
          ),
          ["Loan amount", K(c.principal)],
          ["Interest rate", `${c.interestRate}%`],
          ["Interest amount", K(c.interestAmount)],
          ["Total to repay", K(c.totalDue)],
          ["Loan start date", D(c.issuedAt)],
          ["Due date", D(c.dueAt)],
        ],
        closing: [
          "Please keep this email for your records. If anything above looks incorrect, please reply to this email and we will look into it.",
        ],
      });

    case "Due Date Reminder":
      return render(c.clientName, {
        subject: `Reminder: your CCFLoans loan ${ref} is due on ${D(c.dueAt)}`,
        heading: "A reminder about your loan",
        intro: ["This is a friendly reminder that your loan is due soon."],
        rows: [
          ["Loan reference", ref],
          ["Due date", D(c.dueAt)],
          ["Total to repay", K(c.totalDue)],
          ...when(isPositiveAmount(c.repaid), "Paid so far", K(c.repaid)),
          ["Amount still to pay", K(c.balance)],
        ],
        closing: [
          "If you have already made this payment, thank you, and please ignore this message.",
          "If you have any questions, or would like to talk about your repayment, please reply to this email.",
        ],
      });

    case "Overdue Reminder":
      return render(c.clientName, {
        subject: `Your CCFLoans loan ${ref}: payment reminder`,
        heading: "A reminder about your loan payment",
        intro: [
          `Our records show that your loan was due on ${D(c.dueAt)} and there is still an amount to be paid.`,
        ],
        rows: [
          ["Loan reference", ref],
          ["Due date", D(c.dueAt)],
          ["Total to repay", K(c.totalDue)],
          ...when(isPositiveAmount(c.repaid), "Paid so far", K(c.repaid)),
          ["Amount still to pay", K(c.balance)],
        ],
        closing: [
          "If you have already paid, please reply and tell us the date and how you paid, so we can check our records.",
          "If you are having difficulty making this payment, please reply to this email or contact us so we can talk about it.",
        ],
      });

    case "Carry-forward Proposal": {
      const p = c.proposal;
      if (!p) throw new Error("Proposal details are required");
      return render(c.clientName, {
        subject: `Proposal for your CCFLoans loan ${ref}`,
        heading: "A proposal for your loan",
        intro: [
          `Your loan was due on ${D(c.dueAt)} and has an amount still to be paid. We would like to propose the arrangement below.`,
          "This is a proposal only. Nothing changes unless you agree to it and we confirm it with you, and you are free to decline.",
        ],
        rows: [
          ["Loan reference", ref],
          ["Balance to be carried forward", K(p.carriedAmount)],
          ["Proposed interest rate", `${p.interestRate}%`],
          ["Proposed interest", K(p.interestAmount)],
          ["Proposed new total", K(p.totalDue)],
          ["Proposed new due date", D(p.dueAt)],
        ],
        closing: [
          "Please reply to this email, or contact us, to let us know whether you accept or decline.",
          "Your current loan stays as it is until an arrangement has been agreed and confirmed.",
        ],
      });
    }

    case "Carry-forward Confirmation":
      return render(c.clientName, {
        subject: `Confirmation of your CCFLoans loan arrangement ${ref}`,
        heading: "Your loan arrangement is confirmed",
        intro: [
          `Thank you for agreeing to the arrangement for loan ${c.previousLoanRef ?? ""}. This email confirms the terms you agreed, for your records.`,
        ],
        rows: [
          ["New loan reference", ref],
          ...when(
            c.previousLoanRef,
            "Carried forward from loan",
            c.previousLoanRef ?? "",
          ),
          ["Amount carried forward", K(c.principal)],
          ["Agreed interest rate", `${c.interestRate}%`],
          ["Interest amount", K(c.interestAmount)],
          ["New total to repay", K(c.totalDue)],
          ["New due date", D(c.dueAt)],
          ...when(c.agreement?.method, "Agreed by", c.agreement?.method ?? ""),
          ...when(
            c.agreement?.agreedOn,
            "Agreed on",
            c.agreement?.agreedOn ? D(c.agreement.agreedOn) : "",
          ),
        ],
        closing: [
          "Your earlier loan has been closed as carried forward, and your new loan is shown above. If anything here is incorrect, please reply to this email.",
        ],
      });

    case "Repayment Receipt": {
      const pay = c.payment;
      if (!pay) throw new Error("Payment details are required");
      return render(c.clientName, {
        subject: `Payment receipt for your CCFLoans loan ${ref}`,
        heading: "Payment receipt",
        intro: [
          "Thank you. We have received your payment. This is your receipt.",
        ],
        rows: [
          ["Loan reference", ref],
          ["Amount received", K(pay.amount)],
          ["Date received", D(pay.date)],
          ["Payment method", pay.method],
          ...when(pay.reference, "Reference", pay.reference ?? ""),
          ["Amount still to pay after this payment", K(pay.balanceAfter)],
        ],
        closing: ["Please keep this receipt for your records."],
      });
    }

    case "Loan Completion Notification":
      return render(c.clientName, {
        subject: `Your CCFLoans loan ${ref} is fully paid`,
        heading: "Your loan is fully paid",
        intro: [
          "We are pleased to confirm that your loan has been paid in full. Thank you.",
        ],
        rows: [
          ["Loan reference", ref],
          ["Total paid", K(c.repaid)],
          ...when(
            c.completedOn,
            "Paid in full on",
            c.completedOn ? D(c.completedOn) : "",
          ),
        ],
        closing: [
          "No further payment is due on this loan. Please keep this email for your records.",
        ],
      });
  }
}
