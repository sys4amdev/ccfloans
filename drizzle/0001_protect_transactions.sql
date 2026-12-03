-- Custom SQL migration file, put your code below! --
CREATE OR REPLACE FUNCTION public.protect_transaction_records() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A reversed transaction cannot be changed';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.loan_id IS DISTINCT FROM OLD.loan_id
     OR NEW.type IS DISTINCT FROM OLD.type
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.client_account_id IS DISTINCT FROM OLD.client_account_id
     OR NEW.business_bank_account_id IS DISTINCT FROM OLD.business_bank_account_id
     OR NEW.reference_number IS DISTINCT FROM OLD.reference_number
     OR NEW.transaction_date IS DISTINCT FROM OLD.transaction_date
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.recorded_by IS DISTINCT FROM OLD.recorded_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Recorded transactions cannot be edited. Reverse the payment and record a new one.';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER transactions_protect_update
BEFORE UPDATE ON "transactions"
FOR EACH ROW EXECUTE FUNCTION public.protect_transaction_records();
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ccfloans_app') THEN
    GRANT UPDATE (reversed_at, reversed_by, reversal_reason) ON TABLE public.transactions TO ccfloans_app;
  END IF;
END
$$;