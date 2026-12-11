"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  clearConsent,
  isPrivatePath,
  readConsent,
  saveConsent,
  subscribeConsent,
} from "@/lib/cookie-consent";

const getSnapshot = () => readConsent() ?? "none";
const getServerSnapshot = () => "loading"; // nothing is rendered on the server or during hydration

export function CookieBanner() {
  const pathname = usePathname();
  const state = useSyncExternalStore(
    subscribeConsent,
    getSnapshot,
    getServerSnapshot,
  );

  if (state !== "none" || isPrivatePath(pathname ?? "")) return null;

  return (
    <section
      aria-label="Cookie notice"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm leading-relaxed text-slate-700">
          We use essential cookies to keep this site secure and working. We do
          not use advertising cookies. If we add optional cookies later, such as
          visitor statistics, we will only use them if you accept.{" "}
          <Link
            href="/privacy-policy#cookies"
            className="font-medium underline underline-offset-4 hover:text-orange-600"
          >
            Read more
          </Link>
        </p>
        <div className="flex shrink-0 gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => saveConsent("declined")}
          >
            Decline
          </Button>
          <Button type="button" onClick={() => saveConsent("accepted")}>
            Accept
          </Button>
        </div>
      </div>
    </section>
  );
}

/** A footer link that lets visitors change their mind. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={clearConsent}
      className={
        className ?? "transition-colors hover:text-emerald-800 cursor-pointer"
      }
    >
      Cookie settings
    </button>
  );
}
