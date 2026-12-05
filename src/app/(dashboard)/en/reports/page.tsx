// src/app/(dashboard)/reports/page.tsx

import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { todayPng } from "@/lib/calculations";
import { runReport } from "@/lib/reports";
import {
  CSV_ROW_LIMIT,
  isReportKey,
  PAGE_ROW_LIMIT,
  parseRange,
  presetRanges,
  reportGroups,
  reportInfo,
  type DateRange,
  type ReportKey,
} from "@/lib/report-config";
import { formatDate } from "@/lib/utils";
import { ReportTable } from "@/components/report-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ report?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayPng();

  const key: ReportKey = isReportKey(sp.report ?? "")
    ? (sp.report as ReportKey)
    : "active-loans";
  const info = reportInfo[key];
  const { range, error } = parseRange(sp.from, sp.to, today);
  const data = await runReport(key, range, today, PAGE_ROW_LIMIT);

  const query = (k: ReportKey, r: DateRange = range) => {
    const p = new URLSearchParams({ report: k });
    if (reportInfo[k].ranged) {
      p.set("from", r.from);
      p.set("to", r.to);
    }
    return p.toString();
  };

  return (
    <div className="space-y-6 space-x-4">
      <h1 className="text-2xl font-bold">Reports</h1>

      <nav aria-label="Choose a report" className="space-y-3">
        {reportGroups.map((g) => (
          <div key={g.title} className="space-y-1.5">
            <p className="text-sm font-medium text-muted-foreground">
              {g.title}
            </p>
            <div className="flex flex-wrap gap-2">
              {g.keys.map((k) => (
                <Button
                  key={k}
                  size="sm"
                  variant={k === key ? "slide" : "outline"}
                  nativeButton={false}
                  render={
                    <Link
                      href={`/en/reports?${query(k)}`}
                      aria-current={k === key ? "page" : undefined}
                    >
                      {reportInfo[k].label}
                    </Link>
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">{data.title}</h2>
          <p className="text-sm text-muted-foreground">{data.description}</p>
        </div>

        {info.ranged && (
          <div className="space-y-3">
            <form method="get" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="report" value={key} />
              <div className="space-y-1.5">
                <Label htmlFor="from">From</Label>
                <Input
                  id="from"
                  name="from"
                  type="date"
                  defaultValue={range.from}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="to">To</Label>
                <Input id="to" name="to" type="date" defaultValue={range.to} />
              </div>
              <Button variant="slide" type="submit">
                Apply
              </Button>
            </form>
            <div className="flex flex-wrap gap-2 text-sm">
              {presetRanges(today).map((p) => (
                <Link
                  key={p.label}
                  href={`/en/reports?${query(key, p.range)}`}
                  className="underline"
                >
                  {p.label}
                </Link>
              ))}
            </div>
            {error ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  {error} Showing this month instead.
                </AlertDescription>
              </Alert>
            ) : (
              <p className="text-sm text-muted-foreground">
                {formatDate(range.from)} to {formatDate(range.to)} (PNG time)
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            nativeButton={false}
            variant="outline"
            render={
              <a href={`/api/reports/export?${query(key)}`}>Download CSV</a>
            }
          />

          {data.totalCount !== null && (
            <span className="text-sm text-muted-foreground">
              {data.totalCount} {data.totalCount === 1 ? "row" : "rows"}
            </span>
          )}
        </div>

        <ReportTable
          columns={data.columns}
          rows={data.rows}
          totalRow={data.totalRow}
        />

        {data.truncated && (
          <p className="text-sm text-muted-foreground" role="status">
            Showing the first {PAGE_ROW_LIMIT} rows.
            {data.totalRow
              ? " The total row still covers every row in the date range."
              : " Totals are hidden because not every row is shown."}{" "}
            Choose a shorter date range, or download the CSV (up to{" "}
            {CSV_ROW_LIMIT.toLocaleString("en-US")} rows).
          </p>
        )}
      </section>
    </div>
  );
}
