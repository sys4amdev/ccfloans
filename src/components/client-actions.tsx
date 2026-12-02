// src/components/client-actions.tsx

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Loader2 } from "lucide-react";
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
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono">{full ?? masked}</span>
      <Button
        variant="outline"
        size="sm"
        onClick={full ? () => setFull(null) : show}
        disabled={loading}
      >
        {full ? "Hide" : "Show"}
      </Button>
      {error && (
        <span role="alert" className="text-sm text-destructive">
          Could not load the account number.
        </span>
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
          <Button variant="outline">
            <Archive aria-hidden /> Archive
          </Button>
        }
      />

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Archive {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            The client will be hidden from the main client list. Their loans,
            payments and records are kept.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              confirm();
            }}
          >
            {busy ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Archiving…
              </>
            ) : (
              "Archive client"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
