// src/app/(dashboard)/clients/page.tsx

import Link from "next/link";
import { and, asc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { clientAccounts, clients } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { escapeLike, maskAccountNumber } from "@/lib/utils";
import { ClientFormDialog } from "@/components/forms/client-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export default function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; archived?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <Clients searchParams={searchParams} />
    </Suspense>
  );
}

async function Clients({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    archived?: string;
    new?: string;
  }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const q = (sp.q ?? "").trim().slice(0, 100);
  const showArchived = sp.archived === "1";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);

  const filters: (SQL | undefined)[] = [];
  if (!showArchived) filters.push(isNull(clients.archivedAt));
  if (q) {
    const like = `%${escapeLike(q)}%`;
    const qDigits = q.replace(/\D/g, "");
    filters.push(
      or(
        ilike(clients.fullName, like),
        ilike(clients.email, like),
        ilike(clients.phone, like),
        ilike(clients.company, like),
        qDigits.length >= 3
          ? sql`regexp_replace(${clients.phone}, '[^0-9]', '', 'g') like ${`%${qDigits}%`}`
          : undefined,
      ),
    );
  }

  const rows = await db
    .select({
      id: clients.id,
      fullName: clients.fullName,
      phone: clients.phone,
      location: clients.location,
      archivedAt: clients.archivedAt,
      bankName: clientAccounts.bankName,
      accountNumber: clientAccounts.accountNumber,
    })
    .from(clients)
    .leftJoin(
      clientAccounts,
      and(
        eq(clientAccounts.clientId, clients.id),
        eq(clientAccounts.isPrimary, true),
      ),
    )
    .where(and(...filters))
    .orderBy(asc(clients.fullName))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);

  const hasNext = rows.length > PAGE_SIZE;
  const visible = rows.slice(0, PAGE_SIZE);

  const href = (p: number, archived = showArchived) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (archived) params.set("archived", "1");
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/en/clients${s ? `?${s}` : ""}`;
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-5xl font-light text-orange-600">
            Clients
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your registered clients and their accounts.
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <ClientFormDialog mode="create" defaultOpen={sp.new === "1"} />
        </div>
      </div>

      {/* Search */}
      <form
        method="get"
        className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row"
      >
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search by name, phone, email or company"
          aria-label="Search clients"
          className="min-w-0 flex-1"
        />

        {showArchived && <input type="hidden" name="archived" value="1" />}

        <Button variant="secondary" type="submit" className="w-full sm:w-auto">
          Search
        </Button>
      </form>

      {/* Filters and search controls */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Link
          href={href(1, !showArchived)}
          className="font-medium underline underline-offset-4"
        >
          {showArchived ? "Hide archived clients" : "Show archived clients"}
        </Link>

        {q && (
          <Link
            href={showArchived ? "/en/clients?archived=1" : "/en/clients"}
            className="text-muted-foreground underline underline-offset-4"
          >
            Clear search
          </Link>
        )}
      </div>

      {/* Client list */}
      {visible.length === 0 ? (
        <div className="rounded-xl border px-4 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            {q
              ? "No clients match your search."
              : "No clients yet. Use Register Client to add one."}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile client cards */}
          <div className="grid gap-3 md:hidden">
            {visible.map((c) => (
              <div
                key={c.id}
                className="space-y-3 rounded-xl border bg-card p-4"
              >
                {/* Name and status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/en/clients/${c.id}`}
                      className="wrap-break-word text-sm font-semibold underline underline-offset-4"
                    >
                      {c.fullName}
                    </Link>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {c.phone}
                    </p>
                  </div>

                  <Badge
                    variant={c.archivedAt ? "secondary" : "outline"}
                    className="shrink-0"
                  >
                    {c.archivedAt ? "Archived" : "Active"}
                  </Badge>
                </div>

                {/* Client details */}
                <div className="grid grid-cols-1 gap-3 border-t pt-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Location</p>
                    <p className="mt-1 wrap-break-word text-sm">
                      {c.location || "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Primary Account
                    </p>
                    <p className="mt-1 wrap-break-word font-mono text-sm">
                      {c.accountNumber
                        ? `${c.bankName} ${maskAccountNumber(c.accountNumber)}`
                        : "—"}
                    </p>
                  </div>
                </div>

                {/* View client */}
                <div className="border-t pt-3">
                  <Link
                    href={`/en/clients/${c.id}`}
                    className="text-sm font-medium underline underline-offset-4"
                  >
                    View client details →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop client table */}
          <div className="hidden overflow-x-auto rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Primary Account</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {visible.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link
                        href={`/en/clients/${c.id}`}
                        className="font-medium underline underline-offset-4"
                      >
                        {c.fullName}
                      </Link>
                    </TableCell>

                    <TableCell>{c.phone}</TableCell>

                    <TableCell>{c.location || "—"}</TableCell>

                    <TableCell className="font-mono">
                      {c.accountNumber
                        ? `${c.bankName} ${maskAccountNumber(c.accountNumber)}`
                        : "—"}
                    </TableCell>

                    <TableCell>
                      <Badge variant={c.archivedAt ? "secondary" : "outline"}>
                        {c.archivedAt ? "Archived" : "Active"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* Pagination */}
      {(page > 1 || hasNext) && (
        <div className="flex items-center justify-between gap-3 border-t pt-4">
          {page > 1 ? (
            <Button
              nativeButton={false}
              variant="outline"
              className="min-w-0"
              render={<Link href={href(page - 1)}>Previous</Link>}
            />
          ) : (
            <span />
          )}

          <span className="shrink-0 text-sm text-muted-foreground">
            Page {page}
          </span>

          {hasNext ? (
            <Button
              nativeButton={false}
              variant="outline"
              className="min-w-0"
              render={<Link href={href(page + 1)}>Next</Link>}
            />
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
