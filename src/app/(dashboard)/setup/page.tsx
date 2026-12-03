import { AccountForm } from "@/components/forms/setup-account-form";

export default function SetupPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Setup</h1>
        <p className="text-muted-foreground">
          Configure business settings and manage bank accounts.
        </p>
      </div>

      <AccountForm />

      {/* Your registered bank accounts table goes here */}
    </div>
  );
}
