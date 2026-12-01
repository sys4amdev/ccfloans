import { sql } from "drizzle-orm";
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

const inList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(", "));
const money = (name: string) => numeric(name, { precision: 14, scale: 2 });
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    address: text("address"),
    bankName: text("bank_name").notNull(),
    accountName: text("account_name").notNull(),
    accountNumber: text("account_number").notNull(),
    branch: text("branch"),
    notes: text("notes"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("clients_full_name_idx").on(t.fullName),
    index("clients_phone_idx").on(t.phone),
  ],
).enableRLS();

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    previousLoanId: uuid("previous_loan_id").references(
      (): AnyPgColumn => loans.id,
      { onDelete: "restrict" },
    ),
    cycleNumber: integer("cycle_number").notNull().default(1),
    principalAmount: money("principal_amount").notNull(),
    interestRate: numeric("interest_rate", {
      precision: 5,
      scale: 2,
    }).notNull(),
    interestAmount: money("interest_amount").notNull(),
    totalDue: money("total_due").notNull(),
    issuedAt: date("issued_at", { mode: "string" }).notNull(),
    dueAt: date("due_at", { mode: "string" }).notNull(),
    durationDays: integer("duration_days").notNull(),
    status: text("status", { enum: loanStatuses }).notNull().default("Draft"),
    approvalMethod: text("approval_method"),
    approvalConfirmed: boolean("approval_confirmed").notNull().default(false),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by"),
    termsVersion: text("terms_version"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    carryForwardAt: timestamp("carry_forward_at", { withTimezone: true }),
    carryForwardRate: numeric("carry_forward_rate", { precision: 5, scale: 2 }),
    carryForwardAgreement: text("carry_forward_agreement"),
    carryForwardReason: text("carry_forward_reason"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("loans_client_id_idx").on(t.clientId),
    index("loans_status_idx").on(t.status),
    index("loans_due_at_idx").on(t.dueAt),
    // A loan can be carried forward only once
    uniqueIndex("loans_previous_loan_id_unique")
      .on(t.previousLoanId)
      .where(sql`${t.previousLoanId} is not null`),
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

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    loanId: uuid("loan_id")
      .notNull()
      .references(() => loans.id, { onDelete: "restrict" }),
    type: text("type", { enum: transactionTypes }).notNull(),
    amount: money("amount").notNull(),
    paymentMethod: text("payment_method", { enum: paymentMethods }).notNull(),
    referenceNumber: text("reference_number"),
    transactionDate: date("transaction_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    recordedBy: text("recorded_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("transactions_loan_id_idx").on(t.loanId),
    index("transactions_date_idx").on(t.transactionDate),
    check(
      "transactions_type_check",
      sql`${t.type} in (${inList(transactionTypes)})`,
    ),
    check(
      "transactions_method_check",
      sql`${t.paymentMethod} in (${inList(paymentMethods)})`,
    ),
    check("transactions_amount_positive", sql`${t.amount} > 0`),
  ],
).enableRLS();

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    loanId: uuid("loan_id").references(() => loans.id, {
      onDelete: "restrict",
    }),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    documentType: text("document_type", { enum: documentTypes }).notNull(),
    storageKey: text("storage_key").notNull().unique(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true })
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
