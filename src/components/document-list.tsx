// src/components/document-list.tsx

import Link from "next/link";
import type { DocRow } from "@/lib/documents";
import { formatDate, formatDateTime, formatKina } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const viewHref = (id: string) => `/api/documents/${id}`;

export function DocLinks({ docs }: { docs: DocRow[] }) {
  if (docs.length === 0)
    return <span className="text-muted-foreground">—</span>;
  return (
    <ul className="space-y-0.5">
      {docs.map((d) => (
        <li key={d.id}>
          <a
            href={viewHref(d.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all underline"
          >
            {d.fileName}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function DocumentList({
  docs,
  showLoan,
}: {
  docs: DocRow[];
  showLoan: boolean;
}) {
  if (docs.length === 0) {
    return (
      <p className="rounded-lg border p-4 text-muted-foreground">
        No documents yet.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>File</TableHead>
          <TableHead>Attached to</TableHead>
          <TableHead>Notes</TableHead>
          <TableHead>Uploaded</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {docs.map((d) => (
          <TableRow key={d.id}>
            <TableCell>{d.documentType}</TableCell>
            <TableCell>
              <a
                href={viewHref(d.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all underline"
              >
                {d.fileName}
              </a>
            </TableCell>
            <TableCell>
              {d.transactionId && d.txType && d.txAmount && d.txDate ? (
                `${d.txType} ${formatKina(d.txAmount)} · ${formatDate(d.txDate)}`
              ) : d.loanId ? (
                showLoan ? (
                  <Link
                    href={`/en/loans/${d.loanId}`}
                    className="font-mono underline"
                  >
                    Loan {d.loanId.slice(0, 8)}
                  </Link>
                ) : (
                  "This loan"
                )
              ) : (
                "Client"
              )}
            </TableCell>
            <TableCell>{d.description || "—"}</TableCell>
            <TableCell>{formatDateTime(d.uploadedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
