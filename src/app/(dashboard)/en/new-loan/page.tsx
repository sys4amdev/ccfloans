// src/app/(dashboard)/new-loan/page.tsx

import Link from "next/link";
import { asc, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { clients } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { todayPng } from "@/lib/calculations";
import { LoanForm } from "@/components/forms/loan-form";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function NewLoanPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <NewLoan searchParams={searchParams} />
    </Suspense>
  );
}
async function NewLoan({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const rows = await db
    .select({
      id: clients.id,
      fullName: clients.fullName,
      phone: clients.phone,
    })
    .from(clients)
    .where(isNull(clients.archivedAt))
    .orderBy(asc(clients.fullName))
    .limit(500);

  const preselected = rows.some((r) => r.id === sp.clientId)
    ? sp.clientId!
    : "";

  return (
    <div className="mx-auto w-full min-w-0 space-y-5 pb-6 sm:space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          New Loan
        </h1>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Client not listed?{" "}
          <Link
            href="/en/clients"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Register the client first
          </Link>
          .
        </p>
      </div>

      <div className="min-w-0">
        <LoanForm
          clients={rows}
          today={todayPng()}
          defaultClientId={preselected}
        />
      </div>
    </div>
  );
}
