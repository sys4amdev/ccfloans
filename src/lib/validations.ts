// src/lib/validations.ts

import { z } from "zod";

export const PNG_PHONE = /^(?:\+?675|00675)?\d{7,8}$/;
export const AMOUNT = /^\d{1,6}(\.\d{1,2})?$/; // up to 999,999.99, no commas
export const ACCOUNT_NUMBER = /^[0-9][0-9 -]{3,29}$/;

const optionalText = (max: number) =>
  z.string().trim().max(max, `Please keep this under ${max} characters`);

export const applicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(100, "Please keep this under 100 characters"),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => PNG_PHONE.test(v.replace(/[\s\-()]/g, "")),
      "Enter a valid PNG phone number, e.g. 7123 4567",
    ),
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .refine(
      (v) => v === "" || z.email().safeParse(v).success,
      "Enter a valid email address",
    ),
  address: optionalText(200),
  bankName: z.string().trim().min(2, "Enter your bank name").max(100),
  accountName: z.string().trim().min(2, "Enter the account name").max(100),
  accountNumber: z
    .string()
    .trim()
    .regex(ACCOUNT_NUMBER, "Enter your account number (digits only)"),
  branch: optionalText(100),
  amountRequested: z
    .string()
    .trim()
    .regex(AMOUNT, "Enter an amount in kina, e.g. 500 or 500.50")
    .refine((v) => /[1-9]/.test(v), "Amount must be more than zero"),
  preferredDuration: optionalText(50),
  loanPurpose: optionalText(200),
  notes: optionalText(1000),
  consent: z.boolean().refine((v) => v === true, "You must agree to continue"),
  hp: z.string().optional(), // honeypot
});

export const applicationServerSchema = applicationSchema.extend({
  submissionId: z.uuid(),
});

export const clientSchema = applicationSchema
  .pick({
    fullName: true,
    phone: true,
    email: true,
    address: true,
    bankName: true,
    accountName: true,
    accountNumber: true,
    branch: true,
  })
  .extend({ notes: optionalText(2000) });

// On edit, a blank account number means "Keep the current one"
export const clientEditSchema = clientSchema.extend({
  accountNumber: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || ACCOUNT_NUMBER.test(v),
      "Enter the account number (digits only)",
    ),
});

export type ApplicationFormValues = z.infer<typeof applicationSchema>;
export type ApplicationData = Omit<ApplicationFormValues, "hp">;
export type ClientFormValues = z.infer<typeof clientSchema>;
