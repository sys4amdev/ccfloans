import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-bold">Page Not Found</h1>
      <p className="max-w-md text-muted-foreground">
        Sorry, the page you&apos;re looking for doesn&apos;t exist or may have
        been moved.
      </p>

      <Button
        variant="slide"
        nativeButton={false}
        render={<Link href="/">Return to home page</Link>}
      ></Button>
    </main>
  );
}
