import { AccountForm } from "@/components/forms/setup-account-form";

export default function SetupPage() {
  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Setup</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Configure business settings and manage your registered bank accounts.
        </p>
      </div>

      {/* Business Bank Account Setup */}
      <section className="min-w-0 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">
            Business Bank Accounts
          </h2>
          <p className="text-sm text-muted-foreground">
            Add and manage the bank accounts used for loan disbursements and
            repayments.
          </p>
        </div>

        <div className="min-w-0 rounded-xl border bg-card p-4 shadow-sm sm:p-6">
          <AccountForm />
        </div>
      </section>

      {/* Registered Bank Accounts */}
      <section className="min-w-0 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">
            Registered Accounts
          </h2>
          <p className="text-sm text-muted-foreground">
            View and manage your existing business bank accounts.
          </p>
        </div>

        {/* Place your registered bank accounts table or responsive list here */}
      </section>
    </div>
  );
}
