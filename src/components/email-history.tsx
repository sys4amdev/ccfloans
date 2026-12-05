// src/components/email-history.tsx

import Link from "next/link";
import { and, desc, eq, like } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs, loans } from "@/lib/db/schema";
import { cn, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const entrySchema = z.object({
  emailType: z.string(),
  recipient: z.string(),
  subject: z.string(),
  status: z.enum(["sent", "failed", "unconfirmed"]),
  resendMessageId: z.string().optional(),
  errorName: z.string().optional(),
});

const statusStyle = {
  sent: [
    "Sent",
    "border-green-400 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-100",
  ],
  failed: [
    "Failed",
    "border-red-400 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-100",
  ],
  unconfirmed: [
    "Not confirmed",
    "border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  ],
} as const;

/** Email history for one loan, or for every loan of one client. */
export async function EmailHistory({
  loanId,
  clientId,
}: {
  loanId?: string;
  clientId?: string;
}) {
  if (!loanId && !clientId)
    throw new Error("EmailHistory needs a loanId or clientId");

  const rows = await db
    .select({
      id: auditLogs.id,
      createdAt: auditLogs.createdAt,
      newValues: auditLogs.newValues,
      loanId: loans.id,
    })
    .from(auditLogs)
    .innerJoin(loans, eq(auditLogs.entityId, loans.id))
    .where(
      and(
        eq(auditLogs.entityType, "loan"),
        like(auditLogs.action, "email.%"),
        loanId ? eq(loans.id, loanId) : eq(loans.clientId, clientId!),
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);

  const entries = rows.flatMap((r) => {
    const e = entrySchema.safeParse(r.newValues);
    return e.success ? [{ ...r, ...e.data }] : [];
  });

  if (entries.length === 0) {
    return (
      <p className="rounded-lg border p-4 text-muted-foreground">
        No emails have been sent yet.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>Email</TableHead>
          {!loanId && <TableHead>Loan ID</TableHead>}
          <TableHead>To</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Details</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((e) => {
          const [label, style] = statusStyle[e.status];
          return (
            <TableRow key={e.id}>
              <TableCell>{formatDateTime(e.createdAt)}</TableCell>
              <TableCell>{e.emailType}</TableCell>
              {!loanId && (
                <TableCell>
                  <Link
                    href={`/en/loans/${e.loanId}`}
                    className="font-mono underline"
                  >
                    {e.loanId.slice(0, 8)}
                  </Link>
                </TableCell>
              )}
              <TableCell className="break-all">{e.recipient}</TableCell>
              <TableCell>
                <Badge variant="outline" className={cn("font-medium", style)}>
                  {label}
                </Badge>
              </TableCell>
              <TableCell className="break-all font-mono text-xs">
                {e.status === "sent"
                  ? e.resendMessageId
                  : e.errorName
                    ? `Reason: ${e.errorName}`
                    : "—"}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
