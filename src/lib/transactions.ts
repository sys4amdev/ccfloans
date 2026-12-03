import { isNull } from "drizzle-orm";
import { transactions } from "@/lib/db/schema";

/** Reversed payments stay on the record but are never counted. */
export const notReversed = isNull(transactions.reversedAt);
