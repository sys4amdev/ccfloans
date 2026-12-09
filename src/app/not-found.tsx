import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Undo2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-4 overflow-hidden bg-background p-4 text-center">
      {/* Full-page Skeleton Background */}
      <div className="absolute inset-0 z-0 flex flex-col gap-4 p-6 opacity-20">
        <Skeleton className="h-16 w-full rounded-xl bg-slate-300" />

        <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-full rounded-xl bg-slate-300" />
          <Skeleton className="h-full rounded-xl bg-slate-300" />
          <Skeleton className="h-full rounded-xl bg-slate-300" />
        </div>

        <Skeleton className="h-24 w-full rounded-xl bg-slate-300" />
      </div>

      {/* 404 Content */}
      <div className="relative z-10 flex flex-col items-center gap-4">
        <h1 className="heading-h1">Page Not Found</h1>

        <p className="max-w-md text-slate-900 text-base/relaxed sm:text-xl/snug">
          Sorry, the page you&apos;re looking for doesn&apos;t exist or may have
          been moved.
        </p>

        <Button
          variant="slide"
          nativeButton={false}
          render={
            <Link href="/" className="flex items-center gap-2">
              <Undo2 className="size-4" />
              Back to home
            </Link>
          }
        />
      </div>
    </main>
  );
}
