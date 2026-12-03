import { db } from "@/lib/db";
import { businessBankAccounts } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";

// Get all business bank accounts
export async function getBusinessBankAccounts() {
  return db
    .select()
    .from(businessBankAccounts)
    .orderBy(desc(businessBankAccounts.createdAt));
}

// Get active business bank accounts
export async function getActiveBusinessBankAccounts() {
  return db
    .select()
    .from(businessBankAccounts)
    .where(eq(businessBankAccounts.isActive, true))
    .orderBy(desc(businessBankAccounts.createdAt));
}

// Get account by ID
export async function getBusinessBankAccountById(id: string) {
  const [account] = await db
    .select()
    .from(businessBankAccounts)
    .where(eq(businessBankAccounts.id, id))
    .limit(1);

  return account ?? null;
}

// Check for duplicate bank account
export async function findDuplicateBusinessBankAccount(
  bankName: string,
  accountNumber: string,
) {
  const [duplicate] = await db
    .select({ id: businessBankAccounts.id })
    .from(businessBankAccounts)
    .where(
      and(
        eq(businessBankAccounts.bankName, bankName),
        eq(businessBankAccounts.accountNumber, accountNumber),
      ),
    )
    .limit(1);

  return duplicate ?? null;
}

// Create business bank account
export async function createBusinessBankAccount(data: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch?: string;
}) {
  const [account] = await db
    .insert(businessBankAccounts)
    .values({
      bankName: data.bankName,
      accountName: data.accountName,
      accountNumber: data.accountNumber,
      branch: data.branch || null,
    })
    .returning();

  return account;
}
