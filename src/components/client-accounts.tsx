// src/components/client-accounts.tsx

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import {
  addClientAccount,
  removeClientAccount,
  setPrimaryAccount,
  updateClientAccount,
  type DuplicateClient,
} from "@/app/actions/clients";
import {
  accountEditSchema,
  accountSchema,
  type AccountFormValues,
} from "@/lib/validations";
import { Field } from "@/components/forms/helper-configs";
import { DuplicateWarning } from "@/components/forms/client-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type EditableAccount = {
  id: string;
  bankName: string;
  accountName: string;
  branch: string;
  maskedNumber: string;
};

export function AccountFormDialog(
  props:
    | { mode: "add"; clientId: string; isFirst: boolean }
    | { mode: "edit"; account: EditableAccount },
) {
  const router = useRouter();
  const account = props.mode === "edit" ? props.account : null;
  const defaults: AccountFormValues = account
    ? {
        bankName: account.bankName,
        accountName: account.accountName,
        accountNumber: "",
        branch: account.branch,
        isPrimary: false,
      }
    : {
        bankName: "",
        accountName: "",
        accountNumber: "",
        branch: "",
        isPrimary: false,
      };

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateClient[] | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(
      account ? accountEditSchema : accountSchema,
    ) as unknown as Resolver<AccountFormValues>,
    defaultValues: defaults,
    mode: "onTouched",
  });

  const reg = (name: Exclude<keyof AccountFormValues, "isPrimary">) => ({
    id: `account-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `account-${name}-error` : undefined,
    ...register(name),
  });

  async function save(values: AccountFormValues, confirm: boolean) {
    setSaving(true);
    setServerError(null);
    try {
      const result = account
        ? await updateClientAccount(account.id, values, confirm)
        : await addClientAccount(
            props.mode === "add" ? props.clientId : "",
            values,
            confirm,
          );
      if (result.ok) {
        setOpen(false);
        setDuplicates(null);
        router.refresh();
        return;
      }
      if (result.duplicates) {
        setDuplicates(result.duplicates);
        return;
      }
      setServerError(result.error);
    } catch {
      setServerError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset(defaults);
          setServerError(null);
          setDuplicates(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          account ? (
            <Button variant="outline" size="sm">
              <Pencil aria-hidden /> Edit
            </Button>
          ) : (
            <Button variant="outline" size="sm">
              <Plus aria-hidden /> Add Account
            </Button>
          )
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {account ? "Edit Bank Account" : "Add Bank Account"}
          </DialogTitle>
          <DialogDescription>
            Never enter PINs, passwords or card security codes.
          </DialogDescription>
        </DialogHeader>

        {duplicates && (
          <DuplicateWarning
            duplicates={duplicates}
            busy={saving}
            confirmLabel="Save anyway"
            onBack={() => setDuplicates(null)}
            onConfirm={() => save(getValues(), true)}
          />
        )}
        {serverError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form
          onSubmit={handleSubmit((v) => save(v, false))}
          noValidate
          className="space-y-4"
        >
          <Field
            id="account-bankName"
            label="Bank name"
            error={errors.bankName?.message}
          >
            <Input autoComplete="off" {...reg("bankName")} />
          </Field>
          <Field
            id="account-accountName"
            label="Account name"
            error={errors.accountName?.message}
          >
            <Input autoComplete="off" {...reg("accountName")} />
          </Field>
          <Field
            id="account-accountNumber"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <>
              <Input
                inputMode="numeric"
                autoComplete="off"
                {...reg("accountNumber")}
              />
              {account && (
                <p className="text-sm text-muted-foreground">
                  Current: {account.maskedNumber}. Leave blank to keep it.
                </p>
              )}
            </>
          </Field>
          <Field
            id="account-branch"
            label="Branch"
            optional
            error={errors.branch?.message}
          >
            <Input autoComplete="off" {...reg("branch")} />
          </Field>

          {props.mode === "add" &&
            (props.isFirst ? (
              <p className="text-sm text-muted-foreground">
                This is the first account, so it will be the primary account.
              </p>
            ) : (
              <Controller
                control={control}
                name="isPrimary"
                render={({ field }) => (
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="account-isPrimary"
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(v === true)}
                    />
                    <Label htmlFor="account-isPrimary" className="font-normal">
                      Make this the primary account
                    </Label>
                  </div>
                )}
              />
            ))}

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Saving…
              </>
            ) : account ? (
              "Save changes"
            ) : (
              "Add account"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AccountRowActions({
  account,
  isPrimary,
}: {
  account: EditableAccount;
  isPrimary: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);

  async function makePrimary() {
    setBusy(true);
    setError(null);
    try {
      const r = await setPrimaryAccount(account.id);
      if (r.ok) router.refresh();
      else setError(r.error);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const r = await removeClientAccount(account.id);
      if (r.ok) {
        setRemoveOpen(false);
        router.refresh();
      } else setError(r.error);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Account Actions */}
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {!isPrimary && (
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={makePrimary}
            disabled={busy}
          >
            <Star aria-hidden />
            Make Primary
          </Button>
        )}

        <div className="w-full sm:w-auto">
          <AccountFormDialog mode="edit" account={account} />
        </div>

        <AlertDialog
          open={removeOpen}
          onOpenChange={(next) => {
            setRemoveOpen(next);
            if (next) setError(null);
          }}
        >
          <AlertDialogTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
              >
                <Trash2 aria-hidden />
                Remove Account
              </Button>
            }
          />

          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Remove this account?</AlertDialogTitle>

              <AlertDialogDescription className="leading-relaxed">
                <span className="font-medium text-foreground">
                  {account.bankName} {account.maskedNumber}
                </span>{" "}
                will be removed from this client. Accounts already used in a
                recorded payment cannot be removed.
              </AlertDialogDescription>
            </AlertDialogHeader>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <AlertDialogCancel
                disabled={busy}
                className="mt-0 w-full sm:w-auto"
              >
                Cancel
              </AlertDialogCancel>

              <AlertDialogAction
                disabled={busy}
                className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 sm:w-auto"
                onClick={(e) => {
                  e.preventDefault();
                  remove();
                }}
              >
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    Removing...
                  </>
                ) : (
                  <>
                    <Trash2 aria-hidden />
                    Remove Account
                  </>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Action Error */}
      {error && !removeOpen && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
