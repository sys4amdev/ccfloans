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
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Reports
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View, filter and export your loan business reports.
        </p>
      </div>

      {/* Report navigation */}
      <nav aria-label="Choose a report" className="space-y-5">
        {reportGroups.map((g) => (
          <div key={g.title} className="space-y-2">
            <p className="text-sm font-semibold text-muted-foreground">
              {g.title}
            </p>

            <div className="-mx-1 overflow-x-auto px-1 pb-2">
              <div className="flex w-max min-w-full gap-2 sm:w-auto sm:flex-wrap">
                {g.keys.map((k) => (
                  <Button
                    key={k}
                    size="sm"
                    variant={k === key ? "slide" : "outline"}
                    nativeButton={false}
                    className="min-h-10 shrink-0"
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
          </div>
        ))}
      </nav>

      {/* Selected report */}
      <section className="min-w-0 space-y-5">
        {/* Report title */}
        <div className="space-y-1 border-b pb-4">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {data.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {data.description}
          </p>
        </div>

        {/* Date filters */}
        {info.ranged && (
          <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Report Period</h3>
              <p className="text-xs text-muted-foreground">
                Select a date range to filter your report.
              </p>
            </div>

            <form
              method="get"
              className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <input type="hidden" name="report" value={key} />

              <div className="space-y-1.5">
                <Label htmlFor="from">From</Label>
                <Input
                  id="from"
                  name="from"
                  type="date"
                  defaultValue={range.from}
                  className="h-11 w-full"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="to">To</Label>
                <Input
                  id="to"
                  name="to"
                  type="date"
                  defaultValue={range.to}
                  className="h-11 w-full"
                />
              </div>

              <Button
                variant="slide"
                type="submit"
                className="h-11 w-full sm:w-auto"
              >
                Apply Filters
              </Button>
            </form>

            {/* Preset date ranges */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Quick date ranges
              </p>

              <div className="flex flex-wrap gap-2">
                {presetRanges(today).map((p) => (
                  <Button
                    key={p.label}
                    nativeButton={false}
                    variant="outline"
                    size="sm"
                    className="min-h-9"
                    render={
                      <Link href={`/en/reports?${query(key, p.range)}`}>
                        {p.label}
                      </Link>
                    }
                  />
                ))}
              </div>
            </div>

            {/* Date range information */}
            {error ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  {error} Showing this month instead.
                </AlertDescription>
              </Alert>
            ) : (
              <p className="text-xs text-muted-foreground">
                Showing data from{" "}
                <span className="font-medium text-foreground">
                  {formatDate(range.from)}
                </span>{" "}
                to{" "}
                <span className="font-medium text-foreground">
                  {formatDate(range.to)}
                </span>{" "}
                (PNG time).
              </p>
            )}
          </div>
        )}

        {/* Report actions and metadata */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            nativeButton={false}
            variant="outline"
            className="h-11 w-full sm:w-auto"
            render={
              <a href={`/api/reports/export?${query(key)}`}>Download CSV</a>
            }
          />

          {data.totalCount !== null && (
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 sm:justify-end">
              <span className="text-xs text-muted-foreground sm:hidden">
                Report records
              </span>

              <span className="text-sm font-medium tabular-nums">
                {data.totalCount.toLocaleString("en-US")}{" "}
                {data.totalCount === 1 ? "row" : "rows"}
              </span>
            </div>
          )}
        </div>

        {/* Report table */}
        <div className="min-w-0">
          <ReportTable
            columns={data.columns}
            rows={data.rows}
            totalRow={data.totalRow}
          />
        </div>

        {/* Truncation notice */}
        {data.truncated && (
          <Alert role="status">
            <AlertDescription>
              <span className="font-medium">Report results are limited.</span>
              <span className="mt-1 block">
                Showing the first {PAGE_ROW_LIMIT} rows.
                {data.totalRow
                  ? " The total row still covers every row in the date range."
                  : " Totals are hidden because not every row is shown."}{" "}
                Choose a shorter date range, or download the CSV (up to{" "}
                {CSV_ROW_LIMIT.toLocaleString("en-US")} rows).
              </span>
            </AlertDescription>
          </Alert>
        )}
      </section>
    </div>
  );
}
