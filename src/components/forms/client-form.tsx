// src/components/forms/client-form.tsx

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus } from "lucide-react";
import {
  createClient,
  updateClient,
  type DuplicateClient,
} from "@/app/actions/clients";
import {
  clientEditSchema,
  clientSchema,
  type ClientFormValues,
} from "@/lib/validations";
import { Field } from "@/components/forms/application-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type EditableClient = Omit<ClientFormValues, "accountNumber"> & {
  id: string;
  maskedAccount: string;
};

const empty: ClientFormValues = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  branch: "",
  notes: "",
};

export function ClientFormDialog(
  props: { mode: "create" } | { mode: "edit"; client: EditableClient },
) {
  const router = useRouter();
  const client = props.mode === "edit" ? props.client : null;
  const defaults: ClientFormValues = client
    ? { ...client, accountNumber: "" }
    : empty;

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateClient[] | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(
      client ? clientEditSchema : clientSchema,
    ) as Resolver<ClientFormValues>,
    defaultValues: defaults,
    mode: "onTouched",
  });

  const reg = (name: keyof ClientFormValues) => ({
    id: `client-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `client-${name}-error` : undefined,
    ...register(name),
  });

  function onOpenChange(next: boolean) {
    if (next) {
      reset(defaults);
      setServerError(null);
      setDuplicates(null);
    }
    setOpen(next);
  }

  async function save(values: ClientFormValues, confirm: boolean) {
    setSaving(true);
    setServerError(null);
    try {
      const result = client
        ? await updateClient(client.id, values, confirm)
        : await createClient(values, confirm);
      if (result.ok) {
        setOpen(false);
        setDuplicates(null);
        if (client) router.refresh();
        else router.push(`/clients/${result.id}`);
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger>
        {client ? (
          <Button variant="outline">
            <Pencil aria-hidden /> Edit
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden /> Register Client
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {client ? "Edit Client Details" : "Register Client"}
          </DialogTitle>
          <DialogDescription>
            Fields marked optional can be left empty.
          </DialogDescription>
        </DialogHeader>

        {duplicates && (
          <Alert role="alert">
            <AlertTitle>A similar client already exists</AlertTitle>
            <AlertDescription className="space-y-3">
              <ul className="list-disc pl-5">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link href={`/clients/${d.id}`} className="underline">
                      {d.fullName}
                    </Link>{" "}
                    ({d.phone}){d.archived ? " – archived" : ""}
                  </li>
                ))}
              </ul>
              <p>
                The phone number or account number matches. Is this a different
                person?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDuplicates(null)}
                  disabled={saving}
                >
                  Go back
                </Button>
                <Button
                  size="sm"
                  onClick={() => save(getValues(), true)}
                  disabled={saving}
                >
                  {client ? "Save anyway" : "Register anyway"}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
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
            id="client-fullName"
            label="Full name"
            error={errors.fullName?.message}
          >
            <Input autoComplete="off" {...reg("fullName")} />
          </Field>
          <Field
            id="client-phone"
            label="Phone number"
            error={errors.phone?.message}
          >
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              {...reg("phone")}
            />
          </Field>
          <Field
            id="client-email"
            label="Email"
            optional
            error={errors.email?.message}
          >
            <Input
              type="email"
              inputMode="email"
              autoComplete="off"
              {...reg("email")}
            />
          </Field>
          <Field
            id="client-address"
            label="Address"
            optional
            error={errors.address?.message}
          >
            <Input autoComplete="off" {...reg("address")} />
          </Field>
          <Field
            id="client-bankName"
            label="Bank name"
            error={errors.bankName?.message}
          >
            <Input autoComplete="off" {...reg("bankName")} />
          </Field>
          <Field
            id="client-accountName"
            label="Account name"
            error={errors.accountName?.message}
          >
            <Input autoComplete="off" {...reg("accountName")} />
          </Field>
          <Field
            id="client-accountNumber"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <>
              <Input
                inputMode="numeric"
                autoComplete="off"
                {...reg("accountNumber")}
              />
              {client && (
                <p className="text-sm text-muted-foreground">
                  Current: {client.maskedAccount}. Leave blank to keep it.
                </p>
              )}
            </>
          </Field>
          <Field
            id="client-branch"
            label="Branch"
            optional
            error={errors.branch?.message}
          >
            <Input autoComplete="off" {...reg("branch")} />
          </Field>
          <Field
            id="client-notes"
            label="Notes"
            optional
            error={errors.notes?.message}
          >
            <Textarea rows={3} {...reg("notes")} />
          </Field>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Saving…
              </>
            ) : client ? (
              "Save changes"
            ) : (
              "Register client"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
