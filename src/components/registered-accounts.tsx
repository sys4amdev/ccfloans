import { asc, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { businessBankAccounts } from "@/lib/db/schema";
import { cn, formatDate, maskAccountNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export async function RegisteredAccounts() {
  const accounts = await db
    .select({
      id: businessBankAccounts.id,
      bankName: businessBankAccounts.bankName,
      accountName: businessBankAccounts.accountName,
      accountNumber: businessBankAccounts.accountNumber,
      branch: businessBankAccounts.branch,
      isActive: businessBankAccounts.isActive,
      createdAt: businessBankAccounts.createdAt,
    })
    .from(businessBankAccounts)
    // Active accounts first, then alphabetical
    .orderBy(
      desc(businessBankAccounts.isActive),
      asc(businessBankAccounts.bankName),
      asc(businessBankAccounts.accountName),
    );

  if (accounts.length === 0) {
    return (
      <p className="rounded-lg border p-6 text-center text-muted-foreground">
        No bank accounts registered yet. Add one above. Bank Transfer payments
        need at least one active account.
      </p>
    );
  }

  const activeCount = accounts.filter((a) => a.isActive).length;

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {accounts.length} {accounts.length === 1 ? "account" : "accounts"},{" "}
        {activeCount} active. Only active accounts can be chosen when recording
        a Bank Transfer.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Bank</TableHead>
            <TableHead>Account name</TableHead>
            <TableHead>Account number</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Added</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {accounts.map((a) => (
            <TableRow key={a.id}>
              <TableCell className="font-medium">{a.bankName}</TableCell>
              <TableCell>{a.accountName}</TableCell>
              <TableCell className="font-mono">
                {maskAccountNumber(a.accountNumber)}
              </TableCell>
              <TableCell>{a.branch || "—"}</TableCell>
              <TableCell>
                <Badge
                  variant="outline"
                  className={cn(
                    "font-medium",
                    a.isActive
                      ? "border-green-400 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-100"
                      : "border-gray-300 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
                  )}
                >
                  {a.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell>{formatDate(a.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
