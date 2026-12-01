// src/app/(dashboard)/clients/page.tsx

import Link from "next/link";
import { Suspense } from "react";
import { asc, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { clients } from "@/lib/db/schema";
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
  searchParams: Promise<{ q?: string; page?: string; archived?: string }>;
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
      bankName: clients.bankName,
      accountNumber: clients.accountNumber,
      archivedAt: clients.archivedAt,
    })
    .from(clients)
    .where(
      filters.length
        ? sql.join(filters.filter(Boolean) as SQL[], sql` and `)
        : undefined,
    )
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
    return `/clients${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Clients</h1>
        <ClientFormDialog mode="create" />
      </div>

      <form method="get" className="flex max-w-xl gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search by name, phone or email"
          aria-label="Search clients"
        />
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <Button type="submit">Search</Button>
      </form>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link href={href(1, !showArchived)} className="underline">
          {showArchived ? "Hide archived clients" : "Show archived clients"}
        </Link>
        {q && (
          <Link
            href={showArchived ? "/clients?archived=1" : "/clients"}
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
              <TableHead>Bank</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link
                    href={`/clients/${c.id}`}
                    className="font-medium underline"
                  >
                    {c.fullName}
                  </Link>
                </TableCell>
                <TableCell>{c.phone}</TableCell>
                <TableCell>{c.bankName}</TableCell>
                <TableCell className="font-mono">
                  {maskAccountNumber(c.accountNumber)}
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
              variant="outline"
              render={<Link href={href(page - 1)}>Previous</Link>}
            />
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">Page {page}</span>
          {hasNext ? (
            <Button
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
