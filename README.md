# CCFLoans

A small web app for recording loans for a lending business in Papua New Guinea. It has two parts: a public loan application page (`/`) and a private admin dashboard. **It does not move money.** It only records loans, payments and agreements.

Clients have no accounts. Applications are emailed to the administrator, who registers clients and loans by hand.

## Technology stack

Next.js 16 (App Router, TypeScript strict) · Tailwind CSS + shadcn/ui · Clerk (single admin) · Supabase Postgres (database only) · Drizzle ORM and migrations · Zod + React Hook Form · Decimal.js · Resend (email) · Cloudflare R2 (private documents) · Vitest + Playwright · GitHub Actions · Vercel. Package manager: **pnpm only**.

## Local development

Requires Node.js 20.9 or newer and pnpm.

```bash
pnpm install
cp .env.example .env.local     # then fill in real values
pnpm dev
```

Scripts: `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (unit), `pnpm e2e` (browser), `pnpm db:generate`, `pnpm db:migrate`.

## Environment variables

| Variable                                                                                     | Purpose                                                                                                            |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`                                      | Clerk keys (the secret stays server-side)                                                                          |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`           | Sign-in route and where to land after login                                                                        |
| `ADMIN_CLERK_USER_ID`                                                                        | The one Clerk user allowed into the admin area. **Different in each Clerk instance (development and production).** |
| `DATABASE_URL`                                                                               | Supabase **transaction pooler** string (port 6543). Used by the running app.                                       |
| `DIRECT_URL`                                                                                 | Supabase direct (or session pooler, port 5432) string. Used only for migrations and backups.                       |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL`                                                | Email sending, the sender address, and where applications are delivered                                            |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT` | Cloudflare R2 document storage                                                                                     |
| `NEXT_PUBLIC_APP_URL`                                                                        | The site's public address                                                                                          |

Never commit real values. `.env.example` holds placeholders only.

## Clerk setup

1. Create a Clerk application. Sign in by email only.
2. Set sign-up mode to **Restricted** so nobody can register.
3. Create your admin user in the dashboard and copy its user ID into `ADMIN_CLERK_USER_ID`.
4. Turn on multi-factor authentication and enable it for the admin account.
5. Production needs its own Clerk **production instance** (with your domain and DNS records). Its keys and the admin's user ID are different from development.

## Supabase setup

1. Create a project (use a separate project for production).
2. Copy the connection strings: transaction pooler → `DATABASE_URL`, direct → `DIRECT_URL`. If the direct host is unreachable from your network (IPv6), use the session pooler (port 5432) for `DIRECT_URL`.
3. Check your plan's backup and auto-pause rules (see Backups).
4. Create the restricted app role below, **after** the first migration.

### Restricted database role (do this for production)

The app should not connect as the database owner. This role can read and write what the app needs, but cannot delete transactions, documents or audit logs, and cannot change the schema.

```sql
create role ccfloans_app with login password 'REPLACE_WITH_A_LONG_RANDOM_PASSWORD' bypassrls;
grant usage on schema public to ccfloans_app;
grant select, insert, update on clients, loans to ccfloans_app;
grant select, insert, update, delete on client_accounts to ccfloans_app;
grant select on business_bank_accounts to ccfloans_app;
grant select, insert on transactions, documents, audit_logs to ccfloans_app;
```

Then take the transaction pooler string from Supabase and replace the user `postgres.<project-ref>` with `ccfloans_app.<project-ref>` and use the new password. Put that in `DATABASE_URL`. Keep `DIRECT_URL` on the owner login for migrations.

Check it (both commands must fail with "permission denied"):

```bash
psql "$DATABASE_URL" -c "delete from transactions where false;"
psql "$DATABASE_URL" -c "update audit_logs set action = 'x' where false;"
```

If a future migration adds a table, grant the role access to it by hand.

CCFLoans's own bank accounts are added with SQL (the app only reads them):

```sql
insert into business_bank_accounts (bank_name, account_name, account_number, branch)
values ('BANK NAME', 'ACCOUNT NAME', 'ACCOUNT NUMBER', 'BRANCH');
```

## Drizzle and migrations

The schema is in `src/lib/db/schema.ts`.

```bash
pnpm db:generate     # create a migration after changing the schema, then read the SQL
pnpm db:migrate      # apply migrations (uses DIRECT_URL)
```

Never edit a migration that has already been applied. Never change the production schema by hand. To migrate production without saving its password in a file or shell history:

```bash
read -rs -p "Production DIRECT_URL: " DIRECT_URL; export DIRECT_URL
pnpm db:migrate
unset DIRECT_URL
```

Take a backup before every production migration.

## Resend setup

Create an API key. For production, add and verify your sending domain (the DNS records Resend lists) and set `EMAIL_FROM` to an address on it. Until then Resend only delivers to your own account address. "Sent" in the app means Resend accepted the message. Check Resend's dashboard for bounces.

## Cloudflare R2 setup

Create a private bucket (leave the public `r2.dev` URL and custom domains off). Create an API token with Object Read & Write limited to that bucket. Use a separate bucket and token for production. No CORS rules are needed.

## GitHub workflow

`main` is the stable branch and deploys to production. Work on feature branches, open a pull request, and merge once CI (`.github/workflows/ci.yml`) is green: typecheck, lint, unit tests and a production build, all via pnpm with `--frozen-lockfile`. CI uses dummy values and no secrets. Commit `pnpm-lock.yaml`. Never commit `.env` files.

## Vercel deployment

1. Import the repo. Vercel detects pnpm from the lockfile.
2. **Production** environment variables use the production Clerk, Supabase, Resend and R2 resources. **Preview** variables use the development ones. Never point Preview at production data.
3. Turn on deployment protection for previews so only you can open them.
4. Add your domain and set `NEXT_PUBLIC_APP_URL` to it.
5. Add a Vercel Firewall rate-limit rule for `POST /` (the public form), if your plan allows it.

## Testing

```bash
pnpm test      # unit tests: money, rounding, balances, validation, statuses, email wording, CSV safety
pnpm e2e       # Playwright: public form and signed-out access (needs .env.local with Clerk dev keys)
```

Run both before every release.

## Backups

The data lives in two places and both need backing up:

1. **Supabase database.** Check your plan (Supabase dashboard → Database → Backups) for automatic backups, retention and auto-pause. Use a paid plan for production. Managed backups are not enough on their own, so also keep your own exports:

   ```bash
   mkdir -p ~/ccfloans-backups && cd ~/ccfloans-backups
   STAMP=$(date +%Y-%m-%d)
   pg_dump "$DIRECT_URL" --format=custom --no-owner --no-privileges \
     --schema=public --schema=drizzle --file="ccfloans-db-$STAMP.dump"
   pg_restore --list "ccfloans-db-$STAMP.dump" | head      # confirm it is readable
   gpg --symmetric --cipher-algo AES256 "ccfloans-db-$STAMP.dump"   # encrypt, then delete the plain file
   ```

   `pg_dump` must be the same version as, or newer than, the Supabase database.

2. **R2 documents.** Not covered by database backups. Copy them with rclone (configure an `r2` remote once with `rclone config`). `copy` only adds files, it never deletes:

   ```bash
   rclone copy r2:YOUR_BUCKET ~/ccfloans-backups/documents
   ```

Keep an encrypted copy of both on a second provider or a drive kept offline, and never in a public place. Back up at least weekly, and before every migration.

## Recovery

**Database.** Create a new Supabase project (or a local Postgres), then:

```bash
gpg --decrypt ccfloans-db-YYYY-MM-DD.dump.gpg > restore.dump
pg_restore --no-owner --dbname="NEW_DIRECT_URL" restore.dump
```

Re-create the restricted role (see above), point `DATABASE_URL` and `DIRECT_URL` at the new project in Vercel, redeploy, and check the dashboard figures. **Documents:** `rclone copy ~/ccfloans-backups/documents r2:YOUR_BUCKET`.

**Test restoring before launch, then again every few months.** A backup you have never restored is only a guess. Restore into a scratch database, then compare counts with the source:

```sql
select (select count(*) from clients) clients, (select count(*) from loans) loans,
       (select count(*) from transactions) transactions, (select count(*) from audit_logs) audit_logs,
       (select sum(amount) from transactions) total_amount;
```

## Production checklist

- [ ] All unit tests, e2e tests, typecheck, lint and build pass; CI is green
- [ ] Every manual test table from the build phases has been run and passed on a preview
- [ ] Separate production Supabase, Clerk, Resend and R2 resources; no shared credentials with development
- [ ] Production Clerk instance: sign-ups restricted, MFA on, `ADMIN_CLERK_USER_ID` is the production user's ID
- [ ] Restricted database role created and verified; production `DATABASE_URL` uses it
- [ ] Resend domain verified; `EMAIL_FROM` is on it; a test email arrives
- [ ] R2 bucket is private; a signed link expires; the bare file URL is denied
- [ ] Vercel production variables set; preview protection on; firewall rate-limit rule on `POST /`
- [ ] Backups configured; one restore drill completed and checked against the source
- [ ] `grep -rn "use cache" src/` finds nothing; `pnpm audit --prod` reviewed
- [ ] No secrets in Git history; `.env*` ignored
- [ ] Privacy notice, loan terms, default rate and duration, and carry-forward terms reviewed and approved by a lawyer
- [ ] Business bank accounts added; admin knows the backup and recovery steps
