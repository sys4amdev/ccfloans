import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { clients, loans, transactions } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatKina, maskAccountNumber } from "@/lib/utils";
import { ClientFormDialog } from "@/components/forms/client-form";
import {
  ArchiveClientButton,
  RevealAccountNumber,
} from "@/components/client-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ClientProfile params={params} />
    </Suspense>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}

async function ClientProfile({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client] = await db.select().from(clients).where(eq(clients.id, id));
  if (!client) notFound();

  const clientLoans = await db
    .select()
    .from(loans)
    .where(eq(loans.clientId, id))
    .orderBy(desc(loans.issuedAt), desc(loans.cycleNumber));

  const repayments = await db
    .select({
      id: transactions.id,
      loanId: transactions.loanId,
      amount: transactions.amount,
      paymentMethod: transactions.paymentMethod,
      referenceNumber: transactions.referenceNumber,
      transactionDate: transactions.transactionDate,
    })
    .from(transactions)
    .innerJoin(loans, eq(transactions.loanId, loans.id))
    .where(and(eq(loans.clientId, id), eq(transactions.type, "Repayment")))
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt));

  const archived = client.archivedAt !== null;
  const masked = maskAccountNumber(client.accountNumber);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{client.fullName}</h1>
          <Badge variant={archived ? "secondary" : "outline"}>
            {archived ? "Archived" : "Active"}
          </Badge>
        </div>
        {!archived && (
          <div className="flex gap-2">
            <ClientFormDialog
              mode="edit"
              client={{
                id: client.id,
                fullName: client.fullName,
                phone: client.phone,
                email: client.email ?? "",
                address: client.address ?? "",
                bankName: client.bankName,
                accountName: client.accountName,
                branch: client.branch ?? "",
                notes: client.notes ?? "",
                maskedAccount: masked,
              }}
            />
            <ArchiveClientButton id={client.id} name={client.fullName} />
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Client Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <Detail label="Phone" value={client.phone} />
              <Detail label="Email" value={client.email} />
              <Detail label="Address" value={client.address} />
              <Detail label="Notes" value={client.notes} />
              <Detail label="Registered" value={formatDate(client.createdAt)} />
              <Detail
                label="Last updated"
                value={formatDate(client.updatedAt)}
              />
              {archived && (
                <Detail
                  label="Archived"
                  value={formatDate(client.archivedAt!)}
                />
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Banking Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <Detail label="Bank" value={client.bankName} />
              <Detail label="Account name" value={client.accountName} />
              <div className="grid grid-cols-3 items-center gap-2 py-1">
                <dt className="text-muted-foreground">Account number</dt>
                <dd className="col-span-2">
                  <RevealAccountNumber id={client.id} masked={masked} />
                </dd>
              </div>
              <Detail label="Branch" value={client.branch} />
            </dl>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Loan History</h2>
        {clientLoans.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No loans yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Loan ID</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Money Lent</TableHead>
                <TableHead>Total Due</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Loan Due Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientLoans.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-mono">
                    {l.id.slice(0, 8)}
                  </TableCell>
                  <TableCell>{l.cycleNumber}</TableCell>
                  <TableCell>{formatKina(l.principalAmount)}</TableCell>
                  <TableCell>{formatKina(l.totalDue)}</TableCell>
                  <TableCell>{formatDate(l.issuedAt)}</TableCell>
                  <TableCell>{formatDate(l.dueAt)}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{l.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Repayment History</h2>
        {repayments.length === 0 ? (
          <p className="rounded-lg border p-4 text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Loan ID</TableHead>
                <TableHead>Amount Repaid</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {repayments.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatDate(r.transactionDate)}</TableCell>
                  <TableCell className="font-mono">
                    {r.loanId.slice(0, 8)}
                  </TableCell>
                  <TableCell>{formatKina(r.amount)}</TableCell>
                  <TableCell>{r.paymentMethod}</TableCell>
                  <TableCell>{r.referenceNumber || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
