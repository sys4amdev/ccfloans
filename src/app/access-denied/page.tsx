import { SignOutButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

export default function AccessDeniedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-bold">Access denied</h1>
      <p className="text-muted-foreground">
        This account is not authorized to use CCFLoans.
      </p>
      <SignOutButton redirectUrl="/">
        <Button>Sign out</Button>
      </SignOutButton>
    </main>
  );
}
