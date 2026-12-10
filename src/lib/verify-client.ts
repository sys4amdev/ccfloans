import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { clientAccounts, clients } from "@/lib/db/schema";

export type MatchedClient = { id: string; fullName: string };

/**
 * Active (not archived) clients that have BOTH this account number and this phone on file.
 * Takes digits only (account) and the 7-digit phone key. Used on the server only.
 */
export async function findRegisteredClients(
  accountDigits: string,
  phoneLast7: string,
): Promise<MatchedClient[]> {
  return db
    .selectDistinct({ id: clients.id, fullName: clients.fullName })
    .from(clientAccounts)
    .innerJoin(clients, eq(clientAccounts.clientId, clients.id))
    .where(
      and(
        sql`regexp_replace(${clientAccounts.accountNumber}, '[^0-9]', '', 'g') = ${accountDigits}`,
        sql`right(regexp_replace(${clients.phone}, '[^0-9]', '', 'g'), 7) = ${phoneLast7}`,
        isNull(clients.archivedAt),
      ),
    )
    .limit(3);
}

export async function isRegisteredClient(
  accountDigits: string,
  phoneLast7: string,
): Promise<boolean> {
  return (await findRegisteredClients(accountDigits, phoneLast7)).length > 0;
}
