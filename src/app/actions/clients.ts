// src/app/actions/clients.ts

"use server";

import { and, asc, count, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  auditLogs,
  clientAccounts,
  clients,
  loans,
  transactions,
} from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  accountEditSchema,
  accountSchema,
  clientCreateSchema,
  clientSchema,
  type ClientFormValues,
} from "@/lib/validations";
import { maskAccountNumber } from "@/lib/utils";

export type DuplicateClient = {
  id: string;
  fullName: string;
  phone: string;
  archived: boolean;
};
export type ClientActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string; duplicates?: DuplicateClient[] };

const BAD_FORM = {
  ok: false,
  error: "Please check the form and try again.",
} as const;

const DETAIL_FIELDS = [
  "fullName",
  "phone",
  "email",
  "address",
  "company",
  "location",
  "notes",
] as const;
const ACCOUNT_FIELDS = [
  "bankName",
  "accountName",
  "accountNumber",
  "branch",
] as const;

const nn = (s: string) => (s.trim() === "" ? null : s.trim());
const squash = (s: string) => s.trim().replace(/\s+/g, " ");
const digits = (s: string) => s.replace(/\D/g, "");

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

function refresh(clientId: string) {
  revalidatePath("/en/clients");
  revalidatePath(`/en/clients/${clientId}`);
}

function detailsRow(v: ClientFormValues) {
  return {
    fullName: squash(v.fullName),
    phone: squash(v.phone),
    email: nn(v.email)?.toLowerCase() ?? null,
    address: nn(v.address),
    company: nn(v.company),
    location: nn(v.location),
    notes: nn(v.notes),
  };
}

const showAccount = (f: (typeof ACCOUNT_FIELDS)[number], v: string | null) =>
  f === "accountNumber" && v ? maskAccountNumber(v) : v;

async function findDuplicates(
  phone: string | null,
  accountNumber: string | null,
  excludeClientId?: string,
): Promise<DuplicateClient[]> {
  const found = new Map<string, DuplicateClient>();

  if (phone && digits(phone).length >= 7) {
    const rows = await db
      .select({
        id: clients.id,
        fullName: clients.fullName,
        phone: clients.phone,
        archivedAt: clients.archivedAt,
      })
      .from(clients)
      .where(
        and(
          sql`right(regexp_replace(${clients.phone}, '[^0-9]', '', 'g'), 7) = ${digits(phone).slice(-7)}`,
          excludeClientId ? ne(clients.id, excludeClientId) : undefined,
        ),
      )
      .limit(5);
    for (const r of rows) {
      found.set(r.id, {
        id: r.id,
        fullName: r.fullName,
        phone: r.phone,
        archived: r.archivedAt !== null,
      });
    }
  }

  if (accountNumber) {
    const rows = await db
      .select({
        id: clients.id,
        fullName: clients.fullName,
        phone: clients.phone,
        archivedAt: clients.archivedAt,
      })
      .from(clientAccounts)
      .innerJoin(clients, eq(clientAccounts.clientId, clients.id))
      .where(
        and(
          sql`regexp_replace(${clientAccounts.accountNumber}, '[^0-9]', '', 'g') = ${digits(accountNumber)}`,
          excludeClientId ? ne(clients.id, excludeClientId) : undefined,
        ),
      )
      .limit(5);
    for (const r of rows) {
      found.set(r.id, {
        id: r.id,
        fullName: r.fullName,
        phone: r.phone,
        archived: r.archivedAt !== null,
      });
    }
  }

  return [...found.values()];
}

// ---------------------------------------------------------------
// Clients
// ---------------------------------------------------------------

export async function createClient(
  input: unknown,
  confirmDuplicate = false,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const parsed = clientCreateSchema.safeParse(input);
  if (!parsed.success) return BAD_FORM;
  const v = parsed.data;

  const row = detailsRow(v);
  const account =
    v.accountNumber !== ""
      ? {
          bankName: squash(v.bankName),
          accountName: squash(v.accountName),
          accountNumber: digits(v.accountNumber),
          branch: nn(v.branch),
        }
      : null;

  if (confirmDuplicate !== true) {
    const duplicates = await findDuplicates(
      row.phone,
      account?.accountNumber ?? null,
    );
    if (duplicates.length > 0) {
      return {
        ok: false,
        error: "A similar client already exists.",
        duplicates,
      };
    }
  }

  try {
    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(clients)
        .values(row)
        .returning({ id: clients.id });
      await tx.insert(auditLogs).values({
        entityType: "client",
        entityId: created.id,
        action: "client.created",
        newValues: row,
        performedBy: adminId,
      });

      if (account) {
        const [acct] = await tx
          .insert(clientAccounts)
          .values({ clientId: created.id, ...account, isPrimary: true })
          .returning({ id: clientAccounts.id });
        await tx.insert(auditLogs).values({
          entityType: "client_account",
          entityId: acct.id,
          action: "account.created",
          newValues: {
            clientId: created.id,
            ...account,
            accountNumber: maskAccountNumber(account.accountNumber),
            isPrimary: true,
          },
          performedBy: adminId,
        });
      }
      return created.id;
    });
    refresh(id);
    return { ok: true, id };
  } catch {
    console.error("createClient failed");
    return { ok: false, error: "Could not save the client. Please try again." };
  }
}

export async function updateClient(
  id: unknown,
  input: unknown,
  confirmDuplicate = false,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(id);
  const parsed = clientSchema.safeParse(input);
  if (!idParsed.success || !parsed.success) return BAD_FORM;
  const clientId = idParsed.data;

  const [existing] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId));
  if (!existing) return { ok: false, error: "Client not found." };
  if (existing.archivedAt) {
    return { ok: false, error: "Archived clients cannot be edited." };
  }

  const row = detailsRow(parsed.data);
  const changed = DETAIL_FIELDS.filter((f) => existing[f] !== row[f]);
  if (changed.length === 0) return { ok: true, id: clientId };

  if (confirmDuplicate !== true) {
    const phoneChanged =
      digits(existing.phone).slice(-7) !== digits(row.phone).slice(-7);
    if (phoneChanged) {
      const duplicates = await findDuplicates(row.phone, null, clientId);
      if (duplicates.length > 0) {
        return {
          ok: false,
          error: "A similar client already exists.",
          duplicates,
        };
      }
    }
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(clients).set(row).where(eq(clients.id, clientId));
      await tx.insert(auditLogs).values({
        entityType: "client",
        entityId: clientId,
        action: "client.updated",
        oldValues: Object.fromEntries(changed.map((f) => [f, existing[f]])),
        newValues: Object.fromEntries(changed.map((f) => [f, row[f]])),
        performedBy: adminId,
      });
    });
    refresh(clientId);
    return { ok: true, id: clientId };
  } catch {
    console.error("updateClient failed");
    return {
      ok: false,
      error: "Could not save the changes. Please try again.",
    };
  }
}

export async function archiveClient(id: unknown): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(id);
  if (!idParsed.success) return { ok: false, error: "Client not found." };
  const clientId = idParsed.data;

  const [existing] = await db
    .select({ id: clients.id, archivedAt: clients.archivedAt })
    .from(clients)
    .where(eq(clients.id, clientId));
  if (!existing) return { ok: false, error: "Client not found." };
  if (existing.archivedAt) return { ok: true, id: clientId };

  const [open] = await db
    .select({ n: count() })
    .from(loans)
    .where(
      and(
        eq(loans.clientId, clientId),
        inArray(loans.status, ["Draft", "Approved", "Active", "Overdue"]),
      ),
    );
  if (open.n > 0) {
    return {
      ok: false,
      error:
        "This client has open loans. Close or cancel them before archiving.",
    };
  }

  try {
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(clients)
        .set({ archivedAt: now })
        .where(eq(clients.id, clientId));
      await tx.insert(auditLogs).values({
        entityType: "client",
        entityId: clientId,
        action: "client.archived",
        oldValues: { archivedAt: null },
        newValues: { archivedAt: now.toISOString() },
        performedBy: adminId,
      });
    });
    refresh(clientId);
    return { ok: true, id: clientId };
  } catch {
    console.error("archiveClient failed");
    return {
      ok: false,
      error: "Could not archive the client. Please try again.",
    };
  }
}

// ---------------------------------------------------------------
// Client bank accounts
// ---------------------------------------------------------------

export async function addClientAccount(
  clientIdInput: unknown,
  input: unknown,
  confirmDuplicate = false,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(clientIdInput);
  const parsed = accountSchema.safeParse(input);
  if (!idParsed.success || !parsed.success) return BAD_FORM;
  const clientId = idParsed.data;
  const v = parsed.data;

  const [client] = await db
    .select({ id: clients.id, archivedAt: clients.archivedAt })
    .from(clients)
    .where(eq(clients.id, clientId));
  if (!client) return { ok: false, error: "Client not found." };
  if (client.archivedAt)
    return { ok: false, error: "Archived clients cannot be edited." };

  const row = {
    bankName: squash(v.bankName),
    accountName: squash(v.accountName),
    accountNumber: digits(v.accountNumber),
    branch: nn(v.branch),
  };

  if (confirmDuplicate !== true) {
    const duplicates = await findDuplicates(null, row.accountNumber, clientId);
    if (duplicates.length > 0) {
      return {
        ok: false,
        error: "Another client already has this account number.",
        duplicates,
      };
    }
  }

  try {
    const accountId = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ n: count() })
        .from(clientAccounts)
        .where(eq(clientAccounts.clientId, clientId));
      const makePrimary = v.isPrimary || existing.n === 0;

      if (makePrimary && existing.n > 0) {
        await tx
          .update(clientAccounts)
          .set({ isPrimary: false })
          .where(eq(clientAccounts.clientId, clientId));
      }
      const [acct] = await tx
        .insert(clientAccounts)
        .values({ clientId, ...row, isPrimary: makePrimary })
        .returning({ id: clientAccounts.id });
      await tx.insert(auditLogs).values({
        entityType: "client_account",
        entityId: acct.id,
        action: "account.created",
        newValues: {
          clientId,
          ...row,
          accountNumber: maskAccountNumber(row.accountNumber),
          isPrimary: makePrimary,
        },
        performedBy: adminId,
      });
      return acct.id;
    });
    refresh(clientId);
    return { ok: true, id: accountId };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { ok: false, error: "This client already has that account." };
    }
    console.error("addClientAccount failed");
    return {
      ok: false,
      error: "Could not save the account. Please try again.",
    };
  }
}

export async function updateClientAccount(
  accountIdInput: unknown,
  input: unknown,
  confirmDuplicate = false,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(accountIdInput);
  const parsed = accountEditSchema.safeParse(input);
  if (!idParsed.success || !parsed.success) return BAD_FORM;
  const accountId = idParsed.data;

  const [found] = await db
    .select({ acct: clientAccounts, archivedAt: clients.archivedAt })
    .from(clientAccounts)
    .innerJoin(clients, eq(clientAccounts.clientId, clients.id))
    .where(eq(clientAccounts.id, accountId));
  if (!found) return { ok: false, error: "Account not found." };
  if (found.archivedAt)
    return { ok: false, error: "Archived clients cannot be edited." };
  const existing = found.acct;

  const v = parsed.data;
  const newNumber = v.accountNumber.trim();
  const row = {
    bankName: squash(v.bankName),
    accountName: squash(v.accountName),
    accountNumber:
      newNumber === "" ? existing.accountNumber : digits(newNumber),
    branch: nn(v.branch),
  };

  const changed = ACCOUNT_FIELDS.filter((f) => existing[f] !== row[f]);
  if (changed.length === 0) return { ok: true, id: existing.clientId };

  if (
    confirmDuplicate !== true &&
    existing.accountNumber !== row.accountNumber
  ) {
    const duplicates = await findDuplicates(
      null,
      row.accountNumber,
      existing.clientId,
    );
    if (duplicates.length > 0) {
      return {
        ok: false,
        error: "Another client already has this account number.",
        duplicates,
      };
    }
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(clientAccounts)
        .set(row)
        .where(eq(clientAccounts.id, accountId));
      await tx.insert(auditLogs).values({
        entityType: "client_account",
        entityId: accountId,
        action: "account.updated",
        oldValues: Object.fromEntries(
          changed.map((f) => [f, showAccount(f, existing[f])]),
        ),
        newValues: Object.fromEntries(
          changed.map((f) => [f, showAccount(f, row[f])]),
        ),
        performedBy: adminId,
      });
    });
    refresh(existing.clientId);
    return { ok: true, id: existing.clientId };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { ok: false, error: "This client already has that account." };
    }
    console.error("updateClientAccount failed");
    return {
      ok: false,
      error: "Could not save the account. Please try again.",
    };
  }
}

export async function setPrimaryAccount(
  accountIdInput: unknown,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(accountIdInput);
  if (!idParsed.success) return { ok: false, error: "Account not found." };
  const accountId = idParsed.data;

  const [found] = await db
    .select({ acct: clientAccounts, archivedAt: clients.archivedAt })
    .from(clientAccounts)
    .innerJoin(clients, eq(clientAccounts.clientId, clients.id))
    .where(eq(clientAccounts.id, accountId));
  if (!found) return { ok: false, error: "Account not found." };
  if (found.archivedAt)
    return { ok: false, error: "Archived clients cannot be edited." };
  const clientId = found.acct.clientId;
  if (found.acct.isPrimary) return { ok: true, id: clientId };

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(clientAccounts)
        .set({ isPrimary: false })
        .where(eq(clientAccounts.clientId, clientId));
      await tx
        .update(clientAccounts)
        .set({ isPrimary: true })
        .where(eq(clientAccounts.id, accountId));
      await tx.insert(auditLogs).values({
        entityType: "client_account",
        entityId: accountId,
        action: "account.made_primary",
        oldValues: { isPrimary: false },
        newValues: { isPrimary: true },
        performedBy: adminId,
      });
    });
    refresh(clientId);
    return { ok: true, id: clientId };
  } catch {
    console.error("setPrimaryAccount failed");
    return { ok: false, error: "Could not change the primary account." };
  }
}

export async function removeClientAccount(
  accountIdInput: unknown,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(accountIdInput);
  if (!idParsed.success) return { ok: false, error: "Account not found." };
  const accountId = idParsed.data;

  const [found] = await db
    .select({ acct: clientAccounts, archivedAt: clients.archivedAt })
    .from(clientAccounts)
    .innerJoin(clients, eq(clientAccounts.clientId, clients.id))
    .where(eq(clientAccounts.id, accountId));
  if (!found) return { ok: false, error: "Account not found." };
  if (found.archivedAt)
    return { ok: false, error: "Archived clients cannot be edited." };
  const acct = found.acct;

  const [used] = await db
    .select({ n: count() })
    .from(transactions)
    .where(eq(transactions.clientAccountId, accountId));
  if (used.n > 0) {
    return {
      ok: false,
      error:
        "This account was used in recorded transactions, so it cannot be removed.",
    };
  }

  try {
    await db.transaction(async (tx) => {
      await tx.delete(clientAccounts).where(eq(clientAccounts.id, accountId));

      if (acct.isPrimary) {
        const [next] = await tx
          .select({ id: clientAccounts.id })
          .from(clientAccounts)
          .where(eq(clientAccounts.clientId, acct.clientId))
          .orderBy(asc(clientAccounts.createdAt))
          .limit(1);
        if (next) {
          await tx
            .update(clientAccounts)
            .set({ isPrimary: true })
            .where(eq(clientAccounts.id, next.id));
        }
      }
      await tx.insert(auditLogs).values({
        entityType: "client_account",
        entityId: accountId,
        action: "account.removed",
        oldValues: {
          clientId: acct.clientId,
          bankName: acct.bankName,
          accountName: acct.accountName,
          accountNumber: maskAccountNumber(acct.accountNumber),
        },
        performedBy: adminId,
      });
    });
    refresh(acct.clientId);
    return { ok: true, id: acct.clientId };
  } catch {
    console.error("removeClientAccount failed");
    return {
      ok: false,
      error:
        "Could not remove the account. It may be in use. Please try again.",
    };
  }
}

export async function revealAccountNumber(
  accountIdInput: unknown,
): Promise<{ ok: true; accountNumber: string } | { ok: false }> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(accountIdInput);
  if (!idParsed.success) return { ok: false };

  const [row] = await db
    .select({ accountNumber: clientAccounts.accountNumber })
    .from(clientAccounts)
    .where(eq(clientAccounts.id, idParsed.data));
  if (!row) return { ok: false };

  // Log that it was viewed. The number itself is never logged.
  await db.insert(auditLogs).values({
    entityType: "client_account",
    entityId: idParsed.data,
    action: "account.number_viewed",
    performedBy: adminId,
  });
  return { ok: true, accountNumber: row.accountNumber };
}
