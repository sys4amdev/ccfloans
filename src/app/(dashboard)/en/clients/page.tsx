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
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

export default function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; archived?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Clients</h1>
        <ClientFormDialog mode="create" defaultOpen={sp.new === "1"} />
      </div>

      <form method="get" className="flex max-w-xl gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search by name, phone, email or company"
          aria-label="Search clients"
        />
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <Button variant="secondary" type="submit">
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link href={href(1, !showArchived)} className="underline">
          {showArchived ? "Hide archived clients" : "Show archived clients"}
        </Link>
        {q && (
          <Link
            href={showArchived ? "/en/clients?archived=1" : "/en/clients"}
            className="underline"
          >
            Clear search
          </Link>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border p-6 text-center text-muted-foreground">
          {q
            ? "No clients match your search."
            : "No clients yet. Use Register Client to add one."}
        </p>
      ) : (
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
                    className="font-medium underline"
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
      )}

      {(page > 1 || hasNext) && (
        <div className="flex items-center justify-between">
          {page > 1 ? (
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href={href(page - 1)}>Previous</Link>}
            />
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">Page {page}</span>
          {hasNext ? (
            <Button
              nativeButton={false}
              variant="outline"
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
