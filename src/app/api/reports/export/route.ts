// src/app/api/reports/export/route.ts

import { NextResponse } from "next/server";
import { getAdminId } from "@/lib/auth";
import { todayPng } from "@/lib/calculations";
import { toCsv } from "@/lib/csv";
import { runReport } from "@/lib/reports";
import {
  CSV_ROW_LIMIT,
  isReportKey,
  parseRange,
  reportInfo,
} from "@/lib/report-config";

//export const runtime = "nodejs";

const text = (message: string, status: number) =>
  new NextResponse(message, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export async function GET(request: Request) {
  const adminId = await getAdminId();
  if (!adminId) return text("Not authorized", 403);

  const params = new URL(request.url).searchParams;
  const key = params.get("report") ?? "";
  if (!isReportKey(key)) return text("Unknown report", 400);

  const today = todayPng();
  const { range, error } = parseRange(
    params.get("from") ?? undefined,
    params.get("to") ?? undefined,
    today,
  );
  if (error) return text(error, 400);

  try {
    const data = await runReport(key, range, today, CSV_ROW_LIMIT);
    if (data.truncated) {
      return text(
        `This report has more than ${CSV_ROW_LIMIT} rows. Choose a shorter date range and try again.`,
        413,
      );
    }
    const suffix = reportInfo[key].ranged
      ? `${range.from}_to_${range.to}`
      : today;
    return new NextResponse(toCsv(data.columns, data.rows, data.totalRow), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ccfloans-${key}-${suffix}.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    console.error("Report export failed");
    return text("Could not create the export", 500);
  }
}
