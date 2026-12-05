"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  createBusinessBankAccount,
  findDuplicateBusinessBankAccount,
} from "@/lib/business-bank-accounts";

const accountSchema = z.object({
  bankName: z.string().trim().min(2, "Bank name is required."),
  accountName: z.string().trim().min(2, "Account name is required."),
  accountNumber: z.string().trim().min(3, "Account number is required."),
  branch: z.string().trim().optional(),
});

export type AccountFormState = {
  success: boolean;
  message: string;
};

export async function addBusinessBankAccount(
  _prevState: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const validated = accountSchema.safeParse({
    bankName: formData.get("bankName"),
    accountName: formData.get("accountName"),
    accountNumber: formData.get("accountNumber"),
    branch: formData.get("branch"),
  });

  if (!validated.success) {
    return {
      success: false,
      message:
        validated.error.issues[0]?.message ??
        "Please check your account details.",
    };
  }

  try {
    const duplicate = await findDuplicateBusinessBankAccount(
      validated.data.bankName,
      validated.data.accountNumber,
    );

    if (duplicate) {
      return {
        success: false,
        message: "This bank account is already registered.",
      };
    }

    await createBusinessBankAccount(validated.data);

    revalidatePath("/en/setup");

    return {
      success: true,
      message: "Business bank account added successfully.",
    };
  } catch (error) {
    console.error("Add business bank account error:", error);

    return {
      success: false,
      message: "Failed to add business bank account. Please try again.",
    };
  }
}
