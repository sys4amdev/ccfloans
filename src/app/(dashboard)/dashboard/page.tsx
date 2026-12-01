// src/app/(dashboard)/admin/page.tsx

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { count } from "drizzle-orm";
import { clients } from "@/lib/db/schema";

export default function Dashboardpage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await requireAdmin();

  let status = "Connection failed. Check DATABASE_URL and migrations.";
  try {
    const [row] = await db.select({ n: count() }).from(clients);
    status = `Connected (${row.n} clients)`;
  } catch {
    // keep the failure message
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Database</CardTitle>
        </CardHeader>
        <CardContent>{status}</CardContent>
      </Card>
    </div>
  );
}
