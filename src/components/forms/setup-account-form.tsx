"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Landmark, Loader2, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  addBusinessBankAccount,
  type AccountFormState,
} from "@/app/actions/setup";

const initialState: AccountFormState = {
  success: false,
  message: "",
};

export function AccountForm() {
  const [state, action, pending] = useActionState(
    addBusinessBankAccount,
    initialState,
  );

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      formRef.current?.reset();
    } else {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <Card className="w-full min-w-0 overflow-hidden">
      <CardHeader className="p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Landmark className="size-5 text-primary" />
          </div>

          <div className="min-w-0 space-y-1">
            <CardTitle className="heading-h2">Business Bank Account</CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Add a company bank account for loan disbursements and repayments.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        <form ref={formRef} action={action} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            {/* Bank Name */}
            <div className="min-w-0 space-y-2">
              <Label
                htmlFor="bankName"
                className="text-base/normal sm:text-lg/snug"
              >
                Bank Name *
              </Label>
              <Input
                id="bankName"
                name="bankName"
                placeholder="e.g. BSP, Kina Bank, TISA"
                required
                minLength={2}
                disabled={pending}
                className="h-11 w-full"
              />
            </div>

            {/* Account Name */}
            <div className="min-w-0 space-y-2">
              <Label htmlFor="accountName">Account Name *</Label>
              <Input
                id="accountName"
                name="accountName"
                placeholder="e.g. CCF Loans Limited"
                required
                minLength={2}
                disabled={pending}
                className="h-11 w-full"
              />
            </div>

            {/* Account Number */}
            <div className="min-w-0 space-y-2">
              <Label htmlFor="accountNumber">Account Number *</Label>
              <Input
                id="accountNumber"
                name="accountNumber"
                placeholder="Enter bank account number"
                required
                minLength={3}
                disabled={pending}
                className="h-11 w-full"
              />
            </div>

            {/* Branch */}
            <div className="min-w-0 space-y-2">
              <Label htmlFor="branch">Branch</Label>
              <Input
                id="branch"
                name="branch"
                placeholder="e.g. Port Moresby"
                disabled={pending}
                className="h-11 w-full"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => formRef.current?.reset()}
              className="h-11 w-full sm:w-auto"
            >
              <RotateCcw className="mr-2 size-4" />
              Clear
            </Button>

            <Button
              type="submit"
              disabled={pending}
              className="h-11 w-full sm:w-auto"
            >
              {pending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving Account...
                </>
              ) : (
                <>
                  <Plus className="mr-2 size-4" />
                  Add Bank Account
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
