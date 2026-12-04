import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================
// ENUM-LIKE CONSTANTS
// ============================================================

export const loanStatuses = [
  "Draft",
  "Approved",
  "Active",
  "Overdue",
  "RolledOver",
  "Paid",
  "Cancelled",
] as const;

export const transactionTypes = ["Disbursement", "Repayment"] as const;

export const paymentMethods = ["Cash", "Bank Transfer"] as const;

export const documentTypes = [
  "Loan Agreement",
  "Approval Evidence",
  "Carry-forward Agreement",
  "Repayment Receipt",
  "Bank Transfer Proof",
  "Other",
] as const;

// ============================================================
// HELPERS
// ============================================================

const inList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(", "));

const money = (name: string) => numeric(name, { precision: 14, scale: 2 });

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ============================================================
// 1. CLIENTS
// One client can have multiple bank accounts and loans.
// ============================================================

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),

    email: text("email"),
    address: text("address"),
    company: text("company"),
    location: text("location"),
    notes: text("notes"),

    archivedAt: timestamp("archived_at", {
      withTimezone: true,
    }),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("clients_full_name_idx").on(t.fullName),
    index("clients_phone_idx").on(t.phone),
  ],
).enableRLS();

// ============================================================
// 2. CLIENT BANK ACCOUNTS
// A client can have multiple accounts across different banks.
// ============================================================

export const clientAccounts = pgTable(
  "client_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, {
        onDelete: "restrict",
      }),

    bankName: text("bank_name").notNull(),
    accountName: text("account_name").notNull(),
    accountNumber: text("account_number").notNull(),
    branch: text("branch"),

    isPrimary: boolean("is_primary").notNull().default(false),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("client_accounts_client_id_idx").on(t.clientId),

    index("client_accounts_bank_name_idx").on(t.bankName),

    uniqueIndex("client_accounts_number_unique").on(
      t.clientId,
      t.bankName,
      t.accountNumber,
    ),

    // A client can only have one primary account.
    uniqueIndex("client_accounts_primary_unique")
      .on(t.clientId)
      .where(sql`${t.isPrimary} = true`),
  ],
).enableRLS();

// ============================================================
// 3. BUSINESS BANK ACCOUNTS
// Bank accounts owned by CC Loans.
// Used for loan disbursements and receiving repayments.
// ============================================================

export const businessBankAccounts = pgTable(
  "business_bank_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    bankName: text("bank_name").notNull(),
    accountName: text("account_name").notNull(),
    accountNumber: text("account_number").notNull(),
    branch: text("branch"),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("business_bank_accounts_bank_name_idx").on(t.bankName),

    uniqueIndex("business_bank_accounts_number_unique").on(
      t.bankName,
      t.accountNumber,
    ),
  ],
).enableRLS();

// ============================================================
// 4. LOANS
// Each loan belongs to one client.
// Supports loan rollover/carry-forward.
// ============================================================

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, {
        onDelete: "restrict",
      }),

    previousLoanId: uuid("previous_loan_id").references(
      (): AnyPgColumn => loans.id,
      {
        onDelete: "restrict",
      },
    ),

    cycleNumber: integer("cycle_number").notNull().default(1),

    principalAmount: money("principal_amount").notNull(),

    interestRate: numeric("interest_rate", {
      precision: 5,
      scale: 2,
    }).notNull(),

    interestAmount: money("interest_amount").notNull(),

    totalDue: money("total_due").notNull(),

    issuedAt: date("issued_at", {
      mode: "string",
    }).notNull(),

    dueAt: date("due_at", {
      mode: "string",
    }).notNull(),

    durationDays: integer("duration_days").notNull(),

    status: text("status", {
      enum: loanStatuses,
    })
      .notNull()
      .default("Draft"),

    // Approval information
    approvalMethod: text("approval_method"),

    approvalConfirmed: boolean("approval_confirmed").notNull().default(false),

    approvedAt: timestamp("approved_at", {
      withTimezone: true,
    }),

    approvedBy: text("approved_by"),

    termsVersion: text("terms_version"),

    // Completion
    completedAt: timestamp("completed_at", {
      withTimezone: true,
    }),

    // Carry-forward / rollover
    carryForwardAt: timestamp("carry_forward_at", {
      withTimezone: true,
    }),

    carryForwardRate: numeric("carry_forward_rate", {
      precision: 5,
      scale: 2,
    }),

    carryForwardAgreement: text("carry_forward_agreement"),

    carryForwardReason: text("carry_forward_reason"),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("loans_client_id_idx").on(t.clientId),
    index("loans_status_idx").on(t.status),
    index("loans_due_at_idx").on(t.dueAt),

    // A loan can only be carried forward once.
    uniqueIndex("loans_previous_loan_id_unique")
      .on(t.previousLoanId)
      .where(sql`${t.previousLoanId} IS NOT NULL`),

    check("loans_status_check", sql`${t.status} in (${inList(loanStatuses)})`),

    check("loans_principal_positive", sql`${t.principalAmount} > 0`),

    check("loans_rate_not_negative", sql`${t.interestRate} >= 0`),

    check("loans_interest_not_negative", sql`${t.interestAmount} >= 0`),

    check(
      "loans_total_due_matches",
      sql`${t.totalDue} = ${t.principalAmount} + ${t.interestAmount}`,
    ),

    check("loans_duration_positive", sql`${t.durationDays} > 0`),

    check("loans_due_after_issue", sql`${t.dueAt} >= ${t.issuedAt}`),

    check("loans_cycle_positive", sql`${t.cycleNumber} >= 1`),
  ],
).enableRLS();

// ============================================================
// 5. TRANSACTIONS
// Records loan disbursements and repayments.
//
// Bank Transfer:
// - businessBankAccountId = CC Loans bank account.
// - clientAccountId = Client bank account.
//
// Disbursement: CC Loans -> Client
// Repayment: Client -> CC Loans
//
// Cash: Both bank account IDs must be NULL.
// ============================================================

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    loanId: uuid("loan_id")
      .notNull()
      .references(() => loans.id, {
        onDelete: "restrict",
      }),

    type: text("type", {
      enum: transactionTypes,
    }).notNull(),

    amount: money("amount").notNull(),

    paymentMethod: text("payment_method", {
      enum: paymentMethods,
    }).notNull(),

    // Client's bank account:
    // Destination for disbursement.
    // Source for repayment.
    clientAccountId: uuid("client_account_id").references(
      () => clientAccounts.id,
      {
        onDelete: "restrict",
      },
    ),

    // CC Loans' bank account:
    // Source for disbursement.
    // Destination for repayment.
    businessBankAccountId: uuid("business_bank_account_id").references(
      () => businessBankAccounts.id,
      {
        onDelete: "restrict",
      },
    ),

    referenceNumber: text("reference_number"),

    transactionDate: date("transaction_date", {
      mode: "string",
    }).notNull(),

    notes: text("notes"),

    recordedBy: text("recorded_by").notNull(),
    reversedAt: timestamp("reversed_at", { withTimezone: true }),
    reversedBy: text("reversed_by"),
    reversalReason: text("reversal_reason"),

    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("transactions_one_disbursement_per_loan")
      .on(t.loanId)
      .where(sql`${t.type} = 'Disbursement'`),
    index("transactions_loan_id_idx").on(t.loanId),

    index("transactions_date_idx").on(t.transactionDate),

    index("transactions_client_account_idx").on(t.clientAccountId),

    index("transactions_business_account_idx").on(t.businessBankAccountId),

    check(
      "transactions_type_check",
      sql`${t.type} in (${inList(transactionTypes)})`,
    ),

    check(
      "transactions_method_check",
      sql`${t.paymentMethod} in (${inList(paymentMethods)})`,
    ),

    check("transactions_amount_positive", sql`${t.amount} > 0`),

    // Bank transfers must identify the CC Loans bank account.
    // The client account is optional if the client uses an
    // unregistered or third-party account.
    // Cash transactions must not reference bank accounts.
    check(
      "transactions_bank_account_check",
      sql`(
        (
          ${t.paymentMethod} = 'Cash'
          AND ${t.clientAccountId} IS NULL
          AND ${t.businessBankAccountId} IS NULL
        )
        OR
        (
          ${t.paymentMethod} = 'Bank Transfer'
          AND ${t.businessBankAccountId} IS NOT NULL
        )
      )`,
    ),
    // A payment is either not reversed, or fully reversed (who, when, why). Only repayments can be reversed.
    check(
      "transactions_reversal_check",
      sql`(
        (${t.reversedAt} IS NULL AND ${t.reversedBy} IS NULL AND ${t.reversalReason} IS NULL)
        OR
        (${t.reversedAt} IS NOT NULL AND ${t.reversedBy} IS NOT NULL
         AND ${t.reversalReason} IS NOT NULL AND ${t.type} = 'Repayment')
      )`,
    ),
  ],
).enableRLS();

// ============================================================
// 6. DOCUMENTS
// Stores loan agreements, receipts and supporting documents.
// ============================================================

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, {
        onDelete: "restrict",
      }),

    loanId: uuid("loan_id").references(() => loans.id, {
      onDelete: "restrict",
    }),

    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),

    documentType: text("document_type", {
      enum: documentTypes,
    }).notNull(),

    storageKey: text("storage_key").notNull().unique(),

    fileName: text("file_name").notNull(),

    mimeType: text("mime_type").notNull(),

    uploadedAt: timestamp("uploaded_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    description: text("description"),
  },
  (t) => [
    index("documents_client_id_idx").on(t.clientId),

    index("documents_loan_id_idx").on(t.loanId),

    index("documents_transaction_id_idx").on(t.transactionId),

    check(
      "documents_type_check",
      sql`${t.documentType} in (${inList(documentTypes)})`,
    ),
  ],
).enableRLS();

// ============================================================
// 7. AUDIT LOGS
// Tracks important changes throughout the application.
// ============================================================

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    entityType: text("entity_type").notNull(),

    entityId: uuid("entity_id").notNull(),

    action: text("action").notNull(),

    oldValues: jsonb("old_values"),

    newValues: jsonb("new_values"),

    reason: text("reason"),

    performedBy: text("performed_by").notNull(),

    createdAt: createdAt(),
  },
  (t) => [
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),

    index("audit_logs_created_at_idx").on(t.createdAt),
  ],
).enableRLS();

// ============================================================
// RELATIONS
// ============================================================

// Clients
export const clientsRelations = relations(clients, ({ many }) => ({
  accounts: many(clientAccounts),
  loans: many(loans),
  documents: many(documents),
}));

// Client bank accounts
export const clientAccountsRelations = relations(
  clientAccounts,
  ({ one, many }) => ({
    client: one(clients, {
      fields: [clientAccounts.clientId],
      references: [clients.id],
    }),

    transactions: many(transactions),
  }),
);

// CC Loans bank accounts
export const businessBankAccountsRelations = relations(
  businessBankAccounts,
  ({ many }) => ({
    transactions: many(transactions),
  }),
);

// Loans
export const loansRelations = relations(loans, ({ one, many }) => ({
  client: one(clients, {
    fields: [loans.clientId],
    references: [clients.id],
  }),

  previousLoan: one(loans, {
    fields: [loans.previousLoanId],
    references: [loans.id],
    relationName: "loanRollovers",
  }),

  nextLoan: one(loans, {
    fields: [loans.id],
    references: [loans.previousLoanId],
    relationName: "loanRollovers",
  }),

  transactions: many(transactions),
  documents: many(documents),
}));

// Transactions
export const transactionsRelations = relations(
  transactions,
  ({ one, many }) => ({
    loan: one(loans, {
      fields: [transactions.loanId],
      references: [loans.id],
    }),

    clientAccount: one(clientAccounts, {
      fields: [transactions.clientAccountId],
      references: [clientAccounts.id],
    }),

    businessBankAccount: one(businessBankAccounts, {
      fields: [transactions.businessBankAccountId],
      references: [businessBankAccounts.id],
    }),

    documents: many(documents),
  }),
);

// Documents
export const documentsRelations = relations(documents, ({ one }) => ({
  client: one(clients, {
    fields: [documents.clientId],
    references: [clients.id],
  }),

  loan: one(loans, {
    fields: [documents.loanId],
    references: [loans.id],
  }),

  transaction: one(transactions, {
    fields: [documents.transactionId],
    references: [transactions.id],
  }),
}));
