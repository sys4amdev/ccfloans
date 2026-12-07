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
import { ExternalLink, FileText } from "lucide-react";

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
    <>
      {/* Mobile: Document Cards */}
      <div className="space-y-3 md:hidden">
        {docs.map((d) => (
          <div key={d.id} className="space-y-3 rounded-xl border bg-card p-3">
            {/* Document heading */}
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="size-5" aria-hidden />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {d.documentType}
                </p>

                <a
                  href={viewHref(d.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block break-all text-sm font-semibold text-primary underline underline-offset-4"
                >
                  {d.fileName}
                </a>
              </div>

              <ExternalLink
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </div>

            <div className="border-t" />

            {/* Document details */}
            <dl className="grid grid-cols-1 gap-3 text-sm">
              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">Attached to</dt>
                <dd className="font-medium">
                  {d.transactionId && d.txType && d.txAmount && d.txDate ? (
                    `${d.txType} ${formatKina(d.txAmount)} · ${formatDate(d.txDate)}`
                  ) : d.loanId ? (
                    showLoan ? (
                      <Link
                        href={`/en/loans/${d.loanId}`}
                        className="font-mono text-primary underline underline-offset-4"
                      >
                        Loan {d.loanId.slice(0, 8)}
                      </Link>
                    ) : (
                      "This loan"
                    )
                  ) : (
                    "Client"
                  )}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">Notes</dt>
                <dd className="whitespace-pre-wrap wrap-break-word text-muted-foreground">
                  {d.description || "—"}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">Uploaded</dt>
                <dd className="text-muted-foreground">
                  {formatDateTime(d.uploadedAt)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>

      {/* Desktop: Table */}
      <div className="hidden overflow-hidden rounded-xl border md:block">
        <div className="overflow-x-auto">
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

                  <TableCell className="max-w-64">
                    <a
                      href={viewHref(d.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-medium text-primary underline underline-offset-4"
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
                          className="font-mono text-primary underline underline-offset-4"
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

                  <TableCell className="max-w-64 whitespace-pre-wrap wrap-break-word">
                    {d.description || "—"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(d.uploadedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
