CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"action" text NOT NULL,
	"old_values" jsonb,
	"new_values" jsonb,
	"reason" text,
	"performed_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_bank_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bank_name" text NOT NULL,
	"account_name" text NOT NULL,
	"account_number" text NOT NULL,
	"branch" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_bank_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "client_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"bank_name" text NOT NULL,
	"account_name" text NOT NULL,
	"account_number" text NOT NULL,
	"branch" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "client_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"address" text,
	"company" text,
	"location" text,
	"notes" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clients" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"loan_id" uuid,
	"transaction_id" uuid,
	"document_type" text NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text,
	CONSTRAINT "documents_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "documents_type_check" CHECK ("documents"."document_type" in ('Loan Agreement', 'Approval Evidence', 'Carry-forward Agreement', 'Repayment Receipt', 'Bank Transfer Proof', 'Other'))
);
--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"previous_loan_id" uuid,
	"cycle_number" integer DEFAULT 1 NOT NULL,
	"principal_amount" numeric(14, 2) NOT NULL,
	"interest_rate" numeric(5, 2) NOT NULL,
	"interest_amount" numeric(14, 2) NOT NULL,
	"total_due" numeric(14, 2) NOT NULL,
	"issued_at" date NOT NULL,
	"due_at" date NOT NULL,
	"duration_days" integer NOT NULL,
	"status" text DEFAULT 'Draft' NOT NULL,
	"approval_method" text,
	"approval_confirmed" boolean DEFAULT false NOT NULL,
	"approved_at" timestamp with time zone,
	"approved_by" text,
	"terms_version" text,
	"completed_at" timestamp with time zone,
	"carry_forward_at" timestamp with time zone,
	"carry_forward_rate" numeric(5, 2),
	"carry_forward_agreement" text,
	"carry_forward_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loans_status_check" CHECK ("loans"."status" in ('Draft', 'Approved', 'Active', 'Overdue', 'RolledOver', 'Paid', 'Cancelled')),
	CONSTRAINT "loans_principal_positive" CHECK ("loans"."principal_amount" > 0),
	CONSTRAINT "loans_rate_not_negative" CHECK ("loans"."interest_rate" >= 0),
	CONSTRAINT "loans_interest_not_negative" CHECK ("loans"."interest_amount" >= 0),
	CONSTRAINT "loans_total_due_matches" CHECK ("loans"."total_due" = "loans"."principal_amount" + "loans"."interest_amount"),
	CONSTRAINT "loans_duration_positive" CHECK ("loans"."duration_days" > 0),
	CONSTRAINT "loans_due_after_issue" CHECK ("loans"."due_at" >= "loans"."issued_at"),
	CONSTRAINT "loans_cycle_positive" CHECK ("loans"."cycle_number" >= 1)
);
--> statement-breakpoint
ALTER TABLE "loans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loan_id" uuid NOT NULL,
	"type" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"payment_method" text NOT NULL,
	"client_account_id" uuid,
	"business_bank_account_id" uuid,
	"reference_number" text,
	"transaction_date" date NOT NULL,
	"notes" text,
	"recorded_by" text NOT NULL,
	"reversed_at" timestamp with time zone,
	"reversed_by" text,
	"reversal_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_type_check" CHECK ("transactions"."type" in ('Disbursement', 'Repayment')),
	CONSTRAINT "transactions_method_check" CHECK ("transactions"."payment_method" in ('Cash', 'Bank Transfer')),
	CONSTRAINT "transactions_amount_positive" CHECK ("transactions"."amount" > 0),
	CONSTRAINT "transactions_bank_account_check" CHECK ((
        (
          "transactions"."payment_method" = 'Cash'
          AND "transactions"."client_account_id" IS NULL
          AND "transactions"."business_bank_account_id" IS NULL
        )
        OR
        (
          "transactions"."payment_method" = 'Bank Transfer'
          AND "transactions"."business_bank_account_id" IS NOT NULL
        )
      )),
	CONSTRAINT "transactions_reversal_check" CHECK ((
        ("transactions"."reversed_at" IS NULL AND "transactions"."reversed_by" IS NULL AND "transactions"."reversal_reason" IS NULL)
        OR
        ("transactions"."reversed_at" IS NOT NULL AND "transactions"."reversed_by" IS NOT NULL
         AND "transactions"."reversal_reason" IS NOT NULL AND "transactions"."type" = 'Repayment')
      ))
);
--> statement-breakpoint
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "client_accounts" ADD CONSTRAINT "client_accounts_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_previous_loan_id_loans_id_fk" FOREIGN KEY ("previous_loan_id") REFERENCES "public"."loans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_client_account_id_client_accounts_id_fk" FOREIGN KEY ("client_account_id") REFERENCES "public"."client_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_business_bank_account_id_business_bank_accounts_id_fk" FOREIGN KEY ("business_bank_account_id") REFERENCES "public"."business_bank_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "business_bank_accounts_bank_name_idx" ON "business_bank_accounts" USING btree ("bank_name");--> statement-breakpoint
CREATE UNIQUE INDEX "business_bank_accounts_number_unique" ON "business_bank_accounts" USING btree ("bank_name","account_number");--> statement-breakpoint
CREATE INDEX "client_accounts_client_id_idx" ON "client_accounts" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "client_accounts_bank_name_idx" ON "client_accounts" USING btree ("bank_name");--> statement-breakpoint
CREATE UNIQUE INDEX "client_accounts_number_unique" ON "client_accounts" USING btree ("client_id","bank_name","account_number");--> statement-breakpoint
CREATE UNIQUE INDEX "client_accounts_primary_unique" ON "client_accounts" USING btree ("client_id") WHERE "client_accounts"."is_primary" = true;--> statement-breakpoint
CREATE INDEX "clients_full_name_idx" ON "clients" USING btree ("full_name");--> statement-breakpoint
CREATE INDEX "clients_phone_idx" ON "clients" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "documents_client_id_idx" ON "documents" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "documents_loan_id_idx" ON "documents" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "documents_transaction_id_idx" ON "documents" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "loans_client_id_idx" ON "loans" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "loans_status_idx" ON "loans" USING btree ("status");--> statement-breakpoint
CREATE INDEX "loans_due_at_idx" ON "loans" USING btree ("due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "loans_previous_loan_id_unique" ON "loans" USING btree ("previous_loan_id") WHERE "loans"."previous_loan_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_one_disbursement_per_loan" ON "transactions" USING btree ("loan_id") WHERE "transactions"."type" = 'Disbursement';--> statement-breakpoint
CREATE INDEX "transactions_loan_id_idx" ON "transactions" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "transactions_date_idx" ON "transactions" USING btree ("transaction_date");--> statement-breakpoint
CREATE INDEX "transactions_client_account_idx" ON "transactions" USING btree ("client_account_id");--> statement-breakpoint
CREATE INDEX "transactions_business_account_idx" ON "transactions" USING btree ("business_bank_account_id");