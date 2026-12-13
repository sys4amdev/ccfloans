// src/lib/validations.ts

import { z } from "zod";
import { isValidDate } from "@/lib/calculations";
import { emailTypes } from "@/lib/email-templates";
import { normalizeAccountNumber } from "@/lib/account-number";
import { phoneKey } from "@/lib/phone";

// phase 3:

export const PNG_PHONE = /^(?:\+?675|00675)?\d{7,8}$/;
export const AMOUNT = /^\d{1,6}(\.\d{1,2})?$/; // up to 999,999.99, no commas
export const ACCOUNT_NUMBER = /^[0-9][0-9 -]{3,29}$/;

const optionalText = (max: number) =>
  z.string().trim().max(max, `Please keep this under ${max} characters`);
const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine(
    (value) => value === "" || z.email().safeParse(value).success,
    "Enter a valid email address",
  );

export const applicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(100, "Please keep this under 100 characters")
    .toUpperCase(),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => PNG_PHONE.test(v.replace(/[\s\-()]/g, "")),
      "Enter a valid PNG phone number, e.g. 7123 4567",
    ),
  email: optionalEmail,
  occupation: z.string().trim().min(3, "Enter your Work Place").max(200),
  company: z.string().trim().min(3, "Enter your Work Place").max(200),
  location: z
    .string()
    .trim()
    .min(3, "Enter the location of your work place")
    .max(200),
  address: z.string().trim().min(3, "Enter your address or location").max(200),

  bankName: z
    .string()
    .trim()
    .min(2, "Enter your bank name")
    .max(100)
    .toUpperCase(),
  accountName: z
    .string()
    .trim()
    .min(2, "Enter the account name")
    .max(100)
    .toUpperCase(),
  accountNumber: z
    .string()
    .trim()
    .regex(ACCOUNT_NUMBER, "Enter your account number (digits only)"),
  branch: optionalText(100),
  amountRequested: z
    .string()
    .trim()
    .regex(AMOUNT, "Enter an amount in kina, e.g. 500 or 500.50")
    .refine((v) => Number(v) >= 50, "Minimum amount is K50.00")
    .refine(
      (v) => Number(v) <= 500,
      "Maximum online request is K500. For amounts over K500, please message us on WhatsApp.",
    ),
  loanPurpose: optionalText(200),
  notes: optionalText(1000),
  consent: z.boolean().refine((v) => v === true, "You must agree to continue"),
  hp: z.string().optional(), // honeypot
});

export const applicationServerSchema = applicationSchema.extend({
  submissionId: z.uuid(),
});

const validDate = z.string().refine(isValidDate, "Enter a valid date");

// Phase 4.
export const clientSchema = applicationSchema
  .pick({
    fullName: true,
    phone: true,
  })
  .extend({
    email: optionalEmail,
    address: optionalText(200),
    company: optionalText(100),
    location: optionalText(100),
    notes: optionalText(2000),
  });

// Registering a client: bank account is optional, but all-or-nothing
export const clientCreateSchema = clientSchema
  .extend({
    bankName: z
      .string()
      .trim()
      .max(100, "Please keep this under 100 characters"),
    accountName: z
      .string()
      .trim()
      .max(100, "Please keep this under 100 characters"),
    accountNumber: z.string().trim().max(30, "Account number is too long"),
    branch: optionalText(100),
  })
  .superRefine((v, ctx) => {
    const any =
      v.bankName !== "" || v.accountName !== "" || v.accountNumber !== "";
    if (!any) return;
    if (v.bankName.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["bankName"],
        message: "Enter the bank name",
      });
    }
    if (v.accountName.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["accountName"],
        message: "Enter the account name",
      });
    }
    if (!ACCOUNT_NUMBER.test(v.accountNumber)) {
      ctx.addIssue({
        code: "custom",
        path: ["accountNumber"],
        message: "Enter the account number (digits only)",
      });
    }
  });

export const accountSchema = applicationSchema
  .pick({
    bankName: true,
    accountName: true,
    accountNumber: true,
    branch: true,
  })
  .extend({ isPrimary: z.boolean() });

// On edit, a blank account number means "keep the current one"
export const accountEditSchema = accountSchema.extend({
  accountNumber: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || ACCOUNT_NUMBER.test(v),
      "Enter the account number (digits only)",
    ),
});

// Phase 5.

export const loanSchema = z.object({
  clientId: z.uuid({ error: "Select a client" }),
  principalAmount: z
    .string()
    .trim()
    .regex(AMOUNT, "Enter an amount in kina, e.g. 1000 or 1000.50")
    .refine((v) => /[1-9]/.test(v), "Amount must be more than zero"),
  interestRate: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a rate like 35 or 12.5")
    .refine((v) => Number(v) <= 100, "Rate cannot be more than 100%"),
  durationDays: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "Enter a whole number of days")
    .refine(
      (v) => Number(v) >= 1 && Number(v) <= 365,
      "Duration must be 1 to 365 days",
    ),
  issuedAt: validDate,
});

export const approvalMethods = [
  "Signed agreement",
  "In person",
  "Phone call",
  "Message (SMS / WhatsApp)",
  "Email",
  "Other",
] as const;

export const approveSchema = z.object({
  approvalMethod: z.enum(approvalMethods, {
    error: "Select how the client agreed",
  }),
  approvedOn: validDate,
  note: z.string().trim().max(500, "Please keep this under 500 characters"),
  confirmed: z.boolean().refine((v) => v === true, "Tick the box to confirm"),
});

const optionalId = z
  .string()
  .refine(
    (v) => v === "" || v === "none" || z.uuid().safeParse(v).success,
    "Invalid selection",
  );

export const disbursementSchema = z
  .object({
    paymentMethod: z.enum(["Cash", "Bank Transfer"], {
      error: "Select a payment method",
    }),
    businessBankAccountId: optionalId,
    clientAccountId: optionalId,
    referenceNumber: z
      .string()
      .trim()
      .max(100, "Please keep this under 100 characters"),
    transactionDate: validDate,
    notes: z.string().trim().max(500, "Please keep this under 500 characters"),
    confirmed: z.boolean().refine((v) => v === true, "Tick the box to confirm"),
  })
  .superRefine((v, ctx) => {
    if (
      v.paymentMethod === "Bank Transfer" &&
      (v.businessBankAccountId === "" || v.businessBankAccountId === "none")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["businessBankAccountId"],
        message: "Select the CCFLoans bank account used",
      });
    }
  });

export const cancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Enter a reason")
    .max(500, "Please keep this under 500 characters"),
});

// Phase 6.
// Up to 7 digits so a large balance can still be paid in one go
export const repaymentAmountSchema = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount in kina, e.g. 500 or 500.50")
  .refine((v) => /[1-9]/.test(v), "Amount must be more than zero");

export const repaymentSchema = z
  .object({
    amount: repaymentAmountSchema,
    paymentMethod: z.enum(["Cash", "Bank Transfer"], {
      error: "Select a payment method",
    }),
    businessBankAccountId: optionalId,
    clientAccountId: optionalId,
    referenceNumber: z
      .string()
      .trim()
      .max(100, "Please keep this under 100 characters"),
    transactionDate: validDate,
    notes: z.string().trim().max(500, "Please keep this under 500 characters"),
    confirmed: z.boolean().refine((v) => v === true, "Tick the box to confirm"),
  })
  .superRefine((v, ctx) => {
    if (
      v.paymentMethod === "Bank Transfer" &&
      (v.businessBankAccountId === "" || v.businessBankAccountId === "none")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["businessBankAccountId"],
        message: "Select the CCFLoans account that received the money",
      });
    }
  });

// phase 7.
export const proposeSchema = z.object({
  interestRate: loanSchema.shape.interestRate,
  durationDays: loanSchema.shape.durationDays,
  startDate: validDate,
  reason: z
    .string()
    .trim()
    .min(10, "Explain the reason (at least 10 characters)")
    .max(500, "Please keep this under 500 characters"),
  legalChecked: z
    .boolean()
    .refine((v) => v === true, "Tick the box to confirm"),
});

export const confirmCfFormSchema = z.object({
  agreementMethod: z.enum(approvalMethods, {
    error: "Select how the client agreed",
  }),
  evidenceNote: z
    .string()
    .trim()
    .min(10, "Describe the evidence (at least 10 characters)")
    .max(1000, "Please keep this under 1000 characters"),
  clientAgreed: z
    .boolean()
    .refine((v) => v === true, "Tick the box to confirm"),
  legalChecked: z
    .boolean()
    .refine((v) => v === true, "Tick the box to confirm"),
});

export const confirmCfSchema = confirmCfFormSchema.extend({
  proposalId: z.uuid(),
});
export const cancelCfSchema = cancelSchema.extend({ proposalId: z.uuid() });

// phase 8
const optionalUuid = z
  .string()
  .refine(
    (v) => v === "" || z.uuid().safeParse(v).success,
    "Invalid selection",
  );

export const emailPreviewSchema = z.object({
  type: z.enum(emailTypes, { error: "Select an email" }),
  transactionId: optionalUuid,
});

export const sendEmailSchema = emailPreviewSchema.extend({
  attemptId: z.uuid(),
  allowResend: z.boolean(),
  confirmed: z.boolean().refine((v) => v === true, "Tick the box to confirm"),
});

// phase 11b
export const reverseRepaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Explain why (at least 5 characters)")
    .max(500, "Please keep this under 500 characters"),
  confirmed: z.boolean().refine((v) => v === true, "Tick the box to confirm"),
});

export type ApplicationFormValues = z.infer<typeof applicationSchema>;
export type ApplicationData = Omit<ApplicationFormValues, "hp">;
export type ClientFormValues = z.infer<typeof clientSchema>;
export type ClientCreateValues = z.infer<typeof clientCreateSchema>;
export type AccountFormValues = z.infer<typeof accountSchema>;

// version 2.0
// Step 1: confirm the visitor is a registered client
export const verifyClientSchema = z.object({
  accountNumber: z
    .string()
    .trim()
    .refine(
      (v) => normalizeAccountNumber(v) !== null,
      "Enter your account number using digits only",
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => phoneKey(v) !== null,
      "Enter your phone number, for example 7123 4567",
    ),
});

// Step 2: the short request form
const existingBase = z.object({
  fullName: applicationSchema.shape.fullName,
  amountRequested: applicationSchema.shape.amountRequested,
  differentAccount: z.boolean(),
  notes: optionalText(1000),
  consent: applicationSchema.shape.consent,
  hp: z.string().optional(), // honeypot
});

// Paying into another account needs the bank details in the notes
const hasPayoutDetails = (v: { differentAccount: boolean; notes: string }) =>
  !v.differentAccount || v.notes.length >= 10;
const payoutDetailsIssue = {
  path: ["notes"],
  message: "Enter the bank, account name and account number to pay into",
};

export const existingApplicationSchema = existingBase.refine(
  hasPayoutDetails,
  payoutDetailsIssue,
);

export const existingApplicationServerSchema = existingBase
  .extend({
    submissionId: z.uuid(),
    accountNumber: z.string().trim().max(40),
    phone: z.string().trim().max(30),
  })
  .refine(hasPayoutDetails, payoutDetailsIssue);

export type VerifyClientValues = z.infer<typeof verifyClientSchema>;
export type existingApplicationFormValues = z.infer<
  typeof existingApplicationSchema
>;
