// src/app/error.tsx

"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="max-w-md text-muted-foreground text-base sm:text-xl">
        The page could not be loaded. Please try again. If it keeps happening,
        check your connection or come back in a few minutes.
      </p>
      <Button onClick={reset}>Try again</Button>
      <Button
        variant="link"
        nativeButton={false}
        render={<Link href="/">Return to home page</Link>}
      />{" "}
    </main>
  );
}
