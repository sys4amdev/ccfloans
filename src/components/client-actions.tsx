// src/components/client-actions.tsx

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { archiveClient, revealAccountNumber } from "@/app/actions/clients";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function RevealAccountNumber({
  accountId,
  masked,
}: {
  accountId: string;
  masked: string;
}) {
  const [full, setFull] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  // Hide again automatically after 30 seconds
  useEffect(() => {
    if (!full) return;
    const t = setTimeout(() => setFull(null), 30_000);
    return () => clearTimeout(t);
  }, [full]);

  async function show() {
    setLoading(true);
    setError(false);
    try {
      const r = await revealAccountNumber(accountId);
      if (r.ok) setFull(r.accountNumber);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2.5">
        <LockKeyhole
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />

        <span className="min-w-0 flex-1 break-all font-mono text-sm font-medium tracking-wide">
          {full ?? masked}
        </span>
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-full sm:w-auto"
        onClick={full ? () => setFull(null) : show}
        disabled={loading}
      >
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading...
          </>
        ) : full ? (
          <>
            <EyeOff className="size-4" aria-hidden />
            Hide Number
          </>
        ) : (
          <>
            <Eye className="size-4" aria-hidden />
            Show Number
          </>
        )}
      </Button>

      {error && (
        <p role="alert" className="text-xs text-destructive sm:basis-full">
          Could not load the account number.
        </p>
      )}
    </div>
  );
}

export function ArchiveClientButton({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const r = await archiveClient(id);
      if (r.ok) {
        setOpen(false);
        router.push("/clients");
      } else {
        setError(r.error);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <AlertDialogTrigger
        render={
          <Button variant="outline" className="w-full sm:w-auto">
            <Archive aria-hidden />
            Archive
          </Button>
        }
      />

      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-lg gap-5 rounded-xl p-5 sm:p-6">
        <AlertDialogHeader className="gap-2">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Archive className="size-5" aria-hidden />
          </div>

          <AlertDialogTitle className="text-lg">
            Archive {name}?
          </AlertDialogTitle>

          <AlertDialogDescription className="text-sm leading-relaxed">
            This client will be hidden from the main client list. Their loans,
            payments, and existing records will be preserved and remain
            unchanged.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <AlertDialogCancel disabled={busy} className="mt-0 w-full sm:w-auto">
            Cancel
          </AlertDialogCancel>

          <AlertDialogAction
            disabled={busy}
            className="w-full sm:w-auto"
            onClick={(e) => {
              e.preventDefault();
              confirm();
            }}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Archiving...
              </>
            ) : (
              <>
                <Archive className="size-4" aria-hidden />
                Archive Client
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
