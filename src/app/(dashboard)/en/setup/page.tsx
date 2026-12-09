import Loading from "@/app/loading";
import { AccountForm } from "@/components/forms/setup-account-form";
import { RegisteredAccounts } from "@/components/registered-accounts";
import { requireAdmin } from "@/lib/auth";
import { Suspense } from "react";

export default function SetupPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Setup />
    </Suspense>
  );
}

async function Setup() {
  await requireAdmin();

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="heading-h1">Setup</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Configure business settings and manage your registered bank accounts.
        </p>
      </div>

      {/* Business Bank Account Setup */}
      <section className="min-w-0 space-y-4">
        <AccountForm />
      </section>

      {/* Registered Bank Accounts */}
      <section className="min-w-0 space-y-4">
        <div className="space-y-1">
          <h2 className="heading-h2">Registered Accounts</h2>
          <p className="text-sm text-muted-foreground">
            View your existing business bank accounts.
          </p>
        </div>

        <RegisteredAccounts />
      </section>
    </div>
  );
}
