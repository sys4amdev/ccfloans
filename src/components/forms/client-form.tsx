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
  clientCreateSchema,
  clientSchema,
  type ClientCreateValues,
  type ClientFormValues,
} from "@/lib/validations";
import { Field } from "@/components/forms/helper-configs";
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

export type EditableClient = ClientFormValues & { id: string };

const empty: ClientCreateValues = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  company: "",
  location: "",
  notes: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  branch: "",
};

export function DuplicateWarning({
  duplicates,
  busy,
  confirmLabel,
  onBack,
  onConfirm,
}: {
  duplicates: DuplicateClient[];
  busy: boolean;
  confirmLabel: string;
  onBack: () => void;
  onConfirm: () => void;
}) {
  return (
    <Alert role="alert">
      <AlertTitle>A similar client already exists</AlertTitle>
      <AlertDescription className="space-y-3">
        <ul className="list-disc pl-5">
          {duplicates.map((d) => (
            <li key={d.id}>
              <Link href={`/en/clients/${d.id}`} className="underline">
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
          <Button variant="outline" size="sm" onClick={onBack} disabled={busy}>
            Go back
          </Button>
          <Button size="sm" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

export function ClientFormDialog(
  props:
    | { mode: "create"; defaultOpen?: boolean }
    | { mode: "edit"; client: EditableClient },
) {
  const router = useRouter();
  const client = props.mode === "edit" ? props.client : null;
  const defaults: ClientCreateValues = client ? { ...empty, ...client } : empty;

  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateClient[] | null>(null);
  const [open, setOpen] = useState(
    props.mode === "create" && props.defaultOpen === true,
  );

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<ClientCreateValues>({
    resolver: zodResolver(
      client ? clientSchema : clientCreateSchema,
    ) as unknown as Resolver<ClientCreateValues>,
    defaultValues: defaults,
    mode: "onTouched",
  });

  const reg = (name: keyof ClientCreateValues) => ({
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

  async function save(values: ClientCreateValues, confirm: boolean) {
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
        else router.push(`/en/clients/${result.id}`);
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
      <DialogTrigger
        render={
          client ? (
            <Button variant="outline">
              <Pencil aria-hidden /> Edit
            </Button>
          ) : (
            <Button variant="slide">
              <Plus aria-hidden /> Register Client
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {client ? "Edit Client Details" : "Register Client"}
          </DialogTitle>
          <DialogDescription>
            Fields marked optional can be left empty.
            {client && " Bank accounts are managed on the client page."}
          </DialogDescription>
        </DialogHeader>

        {duplicates && (
          <DuplicateWarning
            duplicates={duplicates}
            busy={saving}
            confirmLabel={client ? "Save anyway" : "Register anyway"}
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
            id="client-company"
            label="Company or workplace"
            optional
            error={errors.company?.message}
          >
            <Input autoComplete="off" {...reg("company")} />
          </Field>
          <Field
            id="client-location"
            label="Location"
            optional
            error={errors.location?.message}
          >
            <Input autoComplete="off" {...reg("location")} />
          </Field>
          <Field
            id="client-notes"
            label="Notes"
            optional
            error={errors.notes?.message}
          >
            <Textarea rows={3} {...reg("notes")} />
          </Field>

          {!client && (
            <fieldset className="space-y-4 rounded-lg border p-4">
              <legend className="px-1 font-semibold">
                Bank account (optional)
              </legend>
              <p className="text-sm text-muted-foreground">
                Leave this section empty if the client has no bank account yet.
                You can add accounts later.
              </p>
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
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  {...reg("accountNumber")}
                />
              </Field>
              <Field
                id="client-branch"
                label="Branch"
                optional
                error={errors.branch?.message}
              >
                <Input autoComplete="off" {...reg("branch")} />
              </Field>
            </fieldset>
          )}

          <Button
            variant="slide"
            type="submit"
            className="w-full"
            disabled={saving}
          >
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
