// src/app/(dashboard)/loans/page.tsx

import Link from "next/link";
import { and, desc, eq, gte, inArray, lt, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { clients, loans } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { displayStatus, todayPng } from "@/lib/calculations";
import { formatDate, formatKina } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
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

const PAGE_SIZE = 20;
const FILTERS = [
  "All",
  "Draft",
  "Approved",
  "Active",
  "Overdue",
  "Paid",
  "RolledOver",
  "Cancelled",
] as const;
type Filter = (typeof FILTERS)[number];

export default function LoansPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Loans searchParams={searchParams} />
    </Suspense>
  );
}

async function Loans({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const filter: Filter = (FILTERS as readonly string[]).includes(
    sp.status ?? "",
  )
    ? (sp.status as Filter)
    : "All";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const today = todayPng();

  let where: SQL | undefined;
  if (filter === "Overdue") {
    where = and(
      inArray(loans.status, ["Active", "Overdue"]),
      lt(loans.dueAt, today),
    );
  } else if (filter === "Active") {
    where = and(
      inArray(loans.status, ["Active", "Overdue"]),
      gte(loans.dueAt, today),
    );
  } else if (filter !== "All") {
    where = eq(loans.status, filter);
  }

  const rows = await db
    .select({
      id: loans.id,
      clientId: loans.clientId,
      clientName: clients.fullName,
      principalAmount: loans.principalAmount,
      totalDue: loans.totalDue,
      dueAt: loans.dueAt,
      status: loans.status,
    })
    .from(loans)
    .innerJoin(clients, eq(loans.clientId, clients.id))
    .where(where)
    .orderBy(desc(loans.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);

  const hasNext = rows.length > PAGE_SIZE;
  const visible = rows.slice(0, PAGE_SIZE);

  const href = (f: Filter, p = 1) => {
    const params = new URLSearchParams();
    if (f !== "All") params.set("status", f);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/en/loans${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Loans</h1>
        <Button
          nativeButton={false}
          variant="slide"
          render={<Link href="/en/new-loan">New Loan</Link>}
        />
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f}
            size="sm"
            nativeButton={false}
            variant={f === filter ? "slide" : "outline"}
            render={
              <Link
                href={href(f)}
                aria-current={f === filter ? "page" : undefined}
              >
                {f === "RolledOver" ? "Rolled Over" : f}
              </Link>
            }
          />
        ))}
      </nav>

      {visible.length === 0 ? (
        <p className="rounded-lg border p-6 text-center text-muted-foreground">
          No loans to show.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Loan ID</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Money Lent</TableHead>
              <TableHead>Total Due</TableHead>
              <TableHead>Loan Due Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((l) => (
              <TableRow key={l.id}>
                <TableCell>
                  <Link
                    href={`/en/loans/${l.id}`}
                    className="font-mono underline"
                  >
                    {l.id.slice(0, 8)}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link
                    href={`/en/clients/${l.clientId}`}
                    className="underline"
                  >
                    {l.clientName}
                  </Link>
                </TableCell>
                <TableCell>{formatKina(l.principalAmount)}</TableCell>
                <TableCell>{formatKina(l.totalDue)}</TableCell>
                <TableCell>{formatDate(l.dueAt)}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={displayStatus(l.status, l.dueAt, today)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {(page > 1 || hasNext) && (
        <div className="flex items-center justify-between">
          {page > 1 ? (
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href={href(filter, page - 1)}>Previous</Link>}
            />
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">Page {page}</span>
          {hasNext ? (
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href={href(filter, page + 1)}>Next</Link>}
            />
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
