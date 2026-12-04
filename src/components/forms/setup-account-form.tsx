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
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-primary/10 p-2">
            <Landmark className="size-5 text-primary" />
          </div>
          <div>
            <CardTitle>Business Bank Account</CardTitle>
            <CardDescription>
              Add a company bank account for loan disbursements and repayments.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form ref={formRef} action={action} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Bank Name */}
            <div className="space-y-2">
              <Label htmlFor="bankName">Bank Name *</Label>
              <Input
                id="bankName"
                name="bankName"
                placeholder="e.g. BSP, Kina Bank, TISA"
                required
                minLength={2}
                disabled={pending}
              />
            </div>

            {/* Account Name */}
            <div className="space-y-2">
              <Label htmlFor="accountName">Account Name *</Label>
              <Input
                id="accountName"
                name="accountName"
                placeholder="e.g. CCF Loans Limited"
                required
                minLength={2}
                disabled={pending}
              />
            </div>

            {/* Account Number */}
            <div className="space-y-2">
              <Label htmlFor="accountNumber">Account Number *</Label>
              <Input
                id="accountNumber"
                name="accountNumber"
                placeholder="Enter bank account number"
                required
                minLength={3}
                disabled={pending}
              />
            </div>

            {/* Branch */}
            <div className="space-y-2">
              <Label htmlFor="branch">Branch</Label>
              <Input
                id="branch"
                name="branch"
                placeholder="e.g. Port Moresby"
                disabled={pending}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => formRef.current?.reset()}
            >
              <RotateCcw className="mr-2 size-4" />
              Clear
            </Button>

            <Button type="submit" disabled={pending}>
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
