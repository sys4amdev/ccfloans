// src/components/status-badge.tsx

import type { DisplayStatus } from "@/lib/calculations";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const styles: Record<DisplayStatus, string> = {
  Draft:
    "border-gray-300 bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100",
  Approved:
    "border-sky-300 bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-100",
  Active:
    "border-blue-300 bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-100",
  "Due Soon":
    "border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  Overdue:
    "border-red-400 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-100",
  RolledOver:
    "border-gray-300 bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100",
  Paid: "border-green-400 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-100",
  Cancelled:
    "border-gray-300 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold tracking-tight",
        styles[status],
      )}
    >
      {status === "RolledOver" ? "Rolled Over" : status}
    </Badge>
  );
}
