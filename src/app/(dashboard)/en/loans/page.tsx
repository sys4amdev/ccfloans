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
import Loading from "@/app/loading";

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
    <Suspense fallback={<Loading />}>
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
    <div className="w-full min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl sm:text-5xl font-light text-orange-600 tracking-tight">
          Loans
        </h1>

        <Button
          nativeButton={false}
          variant="slide"
          render={<Link href="/en/new-loan">New Loan</Link>}
        />
      </div>

      {/* Status filters */}
      <nav
        aria-label="Filter by status"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible"
      >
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

      {/* Empty state */}
      {visible.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          No loans to show.
        </p>
      ) : (
        <>
          {/* Mobile loan cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {visible.map((l) => (
              <div
                key={l.id}
                className="min-w-0 rounded-xl border bg-card p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      Loan ID
                    </p>
                    <Link
                      href={`/en/loans/${l.id}`}
                      className="font-mono text-sm font-semibold underline underline-offset-4"
                    >
                      {l.id.slice(0, 8)}
                    </Link>
                  </div>

                  <StatusBadge
                    status={displayStatus(l.status, l.dueAt, today)}
                  />
                </div>

                <div className="mt-4 min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">
                    Client
                  </p>
                  <Link
                    href={`/en/clients/${l.clientId}`}
                    className="wrap-break-word text-sm font-semibold underline underline-offset-4"
                  >
                    {l.clientName}
                  </Link>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Money Lent</p>
                    <p className="mt-1 wrap-break-word text-sm font-semibold tabular-nums">
                      {formatKina(l.principalAmount)}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Total Due</p>
                    <p className="mt-1 wrap-break-word text-sm font-semibold tabular-nums">
                      {formatKina(l.totalDue)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 border-t pt-3">
                  <p className="text-xs text-muted-foreground">Loan Due Date</p>
                  <p className="mt-1 text-sm font-medium">
                    {formatDate(l.dueAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop and tablet table */}
          <div className="hidden overflow-hidden rounded-xl border md:block">
            <div className="overflow-x-auto">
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
                          className="font-mono underline underline-offset-4"
                        >
                          {l.id.slice(0, 8)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/en/clients/${l.clientId}`}
                          className="underline underline-offset-4"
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
            </div>
          </div>
        </>
      )}

      {/* Pagination */}
      {(page > 1 || hasNext) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div className="flex-1">
            {page > 1 ? (
              <Button
                nativeButton={false}
                variant="outline"
                render={<Link href={href(filter, page - 1)}>Previous</Link>}
              />
            ) : (
              <span />
            )}
          </div>

          <span className="text-sm tabular-nums text-muted-foreground">
            Page {page}
          </span>

          <div className="flex flex-1 justify-end">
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
        </div>
      )}
    </div>
  );
}
