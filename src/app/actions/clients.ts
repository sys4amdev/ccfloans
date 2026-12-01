// src/app/actions/clients.ts

"use server";

import { and, count, eq, inArray, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs, clients, loans } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  clientEditSchema,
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

const FIELDS = [
  "fullName",
  "phone",
  "email",
  "address",
  "bankName",
  "accountName",
  "accountNumber",
  "branch",
  "notes",
] as const;

const nn = (s: string) => (s.trim() === "" ? null : s.trim());
const squash = (s: string) => s.trim().replace(/\s+/g, " ");
const digits = (s: string) => s.replace(/\D/g, "");

function toRow(v: ClientFormValues, accountNumber: string) {
  return {
    fullName: squash(v.fullName),
    phone: squash(v.phone),
    email: nn(v.email)?.toLowerCase() ?? null,
    address: nn(v.address),
    bankName: squash(v.bankName),
    accountName: squash(v.accountName),
    accountNumber,
    branch: nn(v.branch),
    notes: nn(v.notes),
  };
}

const show = (f: (typeof FIELDS)[number], v: string | null) =>
  f === "accountNumber" && v ? maskAccountNumber(v) : v;

async function findDuplicates(
  phone: string | null,
  account: string | null,
  excludeId?: string,
): Promise<DuplicateClient[]> {
  const conds = [];
  if (phone && digits(phone).length >= 7) {
    conds.push(
      sql`right(regexp_replace(${clients.phone}, '[^0-9]', '', 'g'), 7) = ${digits(phone).slice(-7)}`,
    );
  }
  if (account) {
    conds.push(
      sql`regexp_replace(${clients.accountNumber}, '[^0-9]', '', 'g') = ${digits(account)}`,
    );
  }
  if (conds.length === 0) return [];

  const rows = await db
    .select({
      id: clients.id,
      fullName: clients.fullName,
      phone: clients.phone,
      archivedAt: clients.archivedAt,
    })
    .from(clients)
    .where(and(or(...conds), excludeId ? ne(clients.id, excludeId) : undefined))
    .limit(5);

  return rows.map((r) => ({
    id: r.id,
    fullName: r.fullName,
    phone: r.phone,
    archived: r.archivedAt !== null,
  }));
}

export async function createClient(
  input: unknown,
  confirmDuplicate = false,
): Promise<ClientActionResult> {
  const adminId = await requireAdmin();

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please check the form and try again." };
  }
  const row = toRow(parsed.data, parsed.data.accountNumber.trim());

  if (confirmDuplicate !== true) {
    const duplicates = await findDuplicates(row.phone, row.accountNumber);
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
        newValues: {
          ...row,
          accountNumber: maskAccountNumber(row.accountNumber),
        },
        performedBy: adminId,
      });
      return created.id;
    });
    revalidatePath("/clients");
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
  const parsed = clientEditSchema.safeParse(input);
  if (!idParsed.success || !parsed.success) {
    return { ok: false, error: "Please check the form and try again." };
  }
  const clientId = idParsed.data;

  const [existing] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId));
  if (!existing) return { ok: false, error: "Client not found." };
  if (existing.archivedAt) {
    return { ok: false, error: "Archived clients cannot be edited." };
  }

  const newAccount = parsed.data.accountNumber.trim();
  const row = toRow(
    parsed.data,
    newAccount === "" ? existing.accountNumber : newAccount,
  );

  const changed = FIELDS.filter((f) => existing[f] !== row[f]);
  if (changed.length === 0) return { ok: true, id: clientId };

  if (confirmDuplicate !== true) {
    const phoneChanged =
      digits(existing.phone).slice(-7) !== digits(row.phone).slice(-7);
    const accountChanged = existing.accountNumber !== row.accountNumber;
    const duplicates = await findDuplicates(
      phoneChanged ? row.phone : null,
      accountChanged ? row.accountNumber : null,
      clientId,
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
    await db.transaction(async (tx) => {
      await tx.update(clients).set(row).where(eq(clients.id, clientId));
      await tx.insert(auditLogs).values({
        entityType: "client",
        entityId: clientId,
        action: "client.updated",
        oldValues: Object.fromEntries(
          changed.map((f) => [f, show(f, existing[f])]),
        ),
        newValues: Object.fromEntries(changed.map((f) => [f, show(f, row[f])])),
        performedBy: adminId,
      });
    });
    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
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
    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
    return { ok: true, id: clientId };
  } catch {
    console.error("archiveClient failed");
    return {
      ok: false,
      error: "Could not archive the client. Please try again.",
    };
  }
}

export async function revealAccountNumber(
  id: unknown,
): Promise<{ ok: true; accountNumber: string } | { ok: false }> {
  const adminId = await requireAdmin();

  const idParsed = z.uuid().safeParse(id);
  if (!idParsed.success) return { ok: false };

  const [row] = await db
    .select({ accountNumber: clients.accountNumber })
    .from(clients)
    .where(eq(clients.id, idParsed.data));
  if (!row) return { ok: false };

  // Log that it was viewed. The number itself is never logged.
  await db.insert(auditLogs).values({
    entityType: "client",
    entityId: idParsed.data,
    action: "client.account_number_viewed",
    performedBy: adminId,
  });
  return { ok: true, accountNumber: row.accountNumber };
}
