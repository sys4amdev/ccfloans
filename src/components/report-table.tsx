// src/components/report-table.tsx

import Link from "next/link";
import type { CellKind, Column } from "@/lib/report-config";
import { formatDate, formatDateTime, formatKina } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeftRight } from "lucide-react";

const rightAligned = (kind: CellKind) => kind === "money" || kind === "int";

function Cell({ kind, value }: { kind: CellKind; value: string }) {
  if (value === "") return <>—</>;
  switch (kind) {
    case "money":
      return <>{formatKina(value)}</>;
    case "date":
      return <>{formatDate(value)}</>;
    case "datetime":
      return <>{formatDateTime(new Date(value))}</>;
    case "loan":
      return (
        <Link href={`/en/loans/${value}`} className="font-mono underline">
          {value.slice(0, 8)}
        </Link>
      );
    default:
      return <>{value}</>;
  }
}

export function ReportTable({
  columns,
  rows,
  totalRow,
}: {
  columns: Column[];
  rows: string[][];
  totalRow: string[] | null;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border p-6 text-center text-muted-foreground">
        Nothing to show for this report.
      </p>
    );
  }
  return (
    <div className="w-full space-y-2">
      <div className="w-full overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {columns.map((c) => (
                <TableHead
                  key={c.label}
                  className={`whitespace-nowrap ${
                    rightAligned(c.kind) ? "text-right" : ""
                  }`}
                >
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i} className="hover:bg-muted/30">
                {columns.map((c, j) => (
                  <TableCell
                    key={c.label}
                    className={`whitespace-nowrap ${
                      rightAligned(c.kind) ? "text-right tabular-nums" : ""
                    }`}
                  >
                    <Cell kind={c.kind} value={r[j] ?? ""} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>

          {totalRow && (
            <TableFooter>
              <TableRow className="border-t-2 bg-muted/50">
                {columns.map((c, j) => (
                  <TableCell
                    key={c.label}
                    className={`whitespace-nowrap font-semibold ${
                      rightAligned(c.kind) ? "text-right tabular-nums" : ""
                    }`}
                  >
                    {totalRow[j] === ""
                      ? ""
                      : c.kind === "money"
                        ? formatKina(totalRow[j])
                        : totalRow[j]}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <p className="text-xs text-muted-foreground sm:hidden">
        <span className="inline-flex items-center gap-1">
          <ArrowLeftRight className="size-3.5" aria-hidden />
          Swipe horizontally to view all columns
        </span>
      </p>
    </div>
  );
}
