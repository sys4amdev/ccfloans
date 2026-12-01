-- Custom SQL migration file, put your code below! --
REVOKE ALL ON TABLE "client_accounts", "business_bank_accounts" FROM anon, authenticated;