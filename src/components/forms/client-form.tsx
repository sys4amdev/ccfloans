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
    <Alert role="alert" className="min-w-0 space-y-3 p-4">
      <AlertTitle className="text-sm font-semibold leading-relaxed">
        A similar client already exists
      </AlertTitle>

      <AlertDescription className="space-y-4">
        {/* Matching Clients */}
        <ul className="min-w-0 space-y-2">
          {duplicates.map((d) => (
            <li
              key={d.id}
              className="flex min-w-0 flex-col gap-1 rounded-lg border bg-background/50 p-3"
            >
              <Link
                href={`/en/clients/${d.id}`}
                className="w-fit wrap-break-word font-medium text-foreground underline underline-offset-4"
              >
                {d.fullName}
              </Link>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{d.phone}</span>
                {d.archived && (
                  <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                    Archived
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>

        {/* Explanation */}
        <p className="text-sm leading-relaxed">
          The phone number or account number matches an existing client. Are you
          sure this is a different person?
        </p>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            size="sm"
            className="h-10 w-full sm:w-auto"
            onClick={onBack}
            disabled={busy}
          >
            Go back
          </Button>

          <Button
            size="sm"
            className="h-10 w-full sm:w-auto"
            onClick={onConfirm}
            disabled={busy}
          >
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
            <Button variant="outline" className="w-full sm:w-auto">
              <Pencil aria-hidden />
              Edit
            </Button>
          ) : (
            <Button variant="slide" className="w-full sm:w-auto">
              <Plus aria-hidden />
              Register Client
            </Button>
          )
        }
      />

      <DialogContent className="flex h-dvh max-h-dvh w-full max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-xl">
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 text-left sm:px-6">
          <DialogTitle className="text-lg">
            {client ? "Edit Client Details" : "Register Client"}
          </DialogTitle>

          <DialogDescription className="text-sm leading-relaxed">
            Fields marked optional can be left empty.
            {client && " Bank accounts are managed on the client page."}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable Form Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          <div className="space-y-4">
            {/* Duplicate Warning */}
            {duplicates && (
              <DuplicateWarning
                duplicates={duplicates}
                busy={saving}
                confirmLabel={client ? "Save anyway" : "Register anyway"}
                onBack={() => setDuplicates(null)}
                onConfirm={() => save(getValues(), true)}
              />
            )}

            {/* Server Error */}
            {serverError && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            )}

            <form
              id="client-form"
              onSubmit={handleSubmit((v) => save(v, false))}
              noValidate
              className="space-y-5"
            >
              {/* Personal Information */}
              <div className="space-y-4">
                <div className="border-b pb-2">
                  <h3 className="text-sm font-semibold">
                    Personal Information
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Enter the client&apos;s contact details.
                  </p>
                </div>

                <Field
                  id="client-fullName"
                  label="Full name"
                  error={errors.fullName?.message}
                >
                  <Input
                    autoComplete="name"
                    className="h-11"
                    {...reg("fullName")}
                  />
                </Field>

                <Field
                  id="client-phone"
                  label="Phone number"
                  error={errors.phone?.message}
                >
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="h-11"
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
                    autoComplete="email"
                    className="h-11"
                    {...reg("email")}
                  />
                </Field>
              </div>

              {/* Address and Employment */}
              <div className="space-y-4">
                <div className="border-b pb-2">
                  <h3 className="text-sm font-semibold">Additional Details</h3>
                  <p className="text-xs text-muted-foreground">
                    Address, workplace and location information.
                  </p>
                </div>

                <Field
                  id="client-address"
                  label="Address"
                  optional
                  error={errors.address?.message}
                >
                  <Input
                    autoComplete="street-address"
                    className="h-11"
                    {...reg("address")}
                  />
                </Field>

                <Field
                  id="client-company"
                  label="Company or workplace"
                  optional
                  error={errors.company?.message}
                >
                  <Input
                    autoComplete="organization"
                    className="h-11"
                    {...reg("company")}
                  />
                </Field>

                <Field
                  id="client-location"
                  label="Location"
                  optional
                  error={errors.location?.message}
                >
                  <Input className="h-11" {...reg("location")} />
                </Field>

                <Field
                  id="client-notes"
                  label="Notes"
                  optional
                  error={errors.notes?.message}
                >
                  <Textarea rows={3} {...reg("notes")} />
                </Field>
              </div>

              {/* Optional Bank Account */}
              {!client && (
                <fieldset className="space-y-4 rounded-xl border p-4">
                  <legend className="px-2 text-sm font-semibold">
                    Bank Account (Optional)
                  </legend>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Leave this section empty if the client has no bank account
                    yet. You can add accounts later.
                  </p>

                  <Field
                    id="client-bankName"
                    label="Bank name"
                    error={errors.bankName?.message}
                  >
                    <Input
                      className="h-11"
                      autoComplete="off"
                      {...reg("bankName")}
                    />
                  </Field>

                  <Field
                    id="client-accountName"
                    label="Account name"
                    error={errors.accountName?.message}
                  >
                    <Input
                      className="h-11"
                      autoComplete="off"
                      {...reg("accountName")}
                    />
                  </Field>

                  <Field
                    id="client-accountNumber"
                    label="Account number"
                    error={errors.accountNumber?.message}
                  >
                    <Input
                      inputMode="numeric"
                      autoComplete="off"
                      className="h-11"
                      {...reg("accountNumber")}
                    />
                  </Field>

                  <Field
                    id="client-branch"
                    label="Branch"
                    optional
                    error={errors.branch?.message}
                  >
                    <Input
                      className="h-11"
                      autoComplete="off"
                      {...reg("branch")}
                    />
                  </Field>
                </fieldset>
              )}
            </form>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <Button
            variant="slide"
            type="submit"
            form="client-form"
            className="h-11 w-full"
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Saving…
              </>
            ) : client ? (
              "Save changes"
            ) : (
              <>
                <Plus className="size-4" aria-hidden />
                Register client
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
