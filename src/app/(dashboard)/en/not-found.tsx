import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function DashboardNotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-bold">Page Not Found</h1>

      <p className="max-w-md text-muted-foreground">
        The page you&apos;re looking for doesn&apos;t exist or you may not have
        access to it. Please check the URL and try again.
      </p>

      <Button
        variant="slide"
        nativeButton={false}
        render={<Link href="/en">Return to Dashboard</Link>}
      />
    </main>
  );
}
