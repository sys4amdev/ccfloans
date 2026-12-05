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
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead
              key={c.label}
              className={rightAligned(c.kind) ? "text-right" : undefined}
            >
              {c.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            {columns.map((c, j) => (
              <TableCell
                key={c.label}
                className={
                  rightAligned(c.kind) ? "text-right tabular-nums" : undefined
                }
              >
                <Cell kind={c.kind} value={r[j] ?? ""} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      {totalRow && (
        <TableFooter>
          <TableRow>
            {columns.map((c, j) => (
              <TableCell
                key={c.label}
                className={
                  rightAligned(c.kind)
                    ? "text-right font-semibold tabular-nums"
                    : "font-semibold"
                }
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
  );
}
