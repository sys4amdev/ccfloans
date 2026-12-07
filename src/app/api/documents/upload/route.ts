// src/app/api/documents/upload/route.ts

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  auditLogs,
  clients,
  documents,
  loans,
  transactions,
} from "@/lib/db/schema";
import { getAdminId } from "@/lib/auth";
import {
  buildFileName,
  checkDocumentTarget,
  detectFileType,
  documentTarget,
  MAX_FILE_BYTES,
  uploadDocumentTypes,
} from "@/lib/files";
import { deleteObject, putObject } from "@/lib/storage";

//export const runtime = "nodejs";

const MAX_DOCS_PER_CLIENT = 200;

const reply = (error: string, status: number) =>
  NextResponse.json({ ok: false, error }, { status });

const idField = z
  .string()
  .refine((v) => v === "" || z.uuid().safeParse(v).success, "Invalid id");

const fieldsSchema = z.object({
  documentType: z.enum(uploadDocumentTypes),
  loanId: idField,
  transactionId: idField,
  clientId: idField,
  description: z.string().trim().max(200),
});

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};

type Target = {
  clientId: string;
  loanId: string | null;
  transactionId: string | null;
  loanStatus?: string;
  txType?: string;
  txMethod?: string;
};

export async function POST(request: Request) {
  const adminId = await getAdminId();
  if (!adminId) return reply("Not authorized.", 403);

  // Stop obviously oversized requests before reading them
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_FILE_BYTES + 100_000)
    return reply("The file is too large. Maximum 4 MB.", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply("Could not read the upload.", 400);
  }

  const file = form.get("file");
  const parsed = fieldsSchema.safeParse({
    documentType: text(form, "documentType"),
    loanId: text(form, "loanId"),
    transactionId: text(form, "transactionId"),
    clientId: text(form, "clientId"),
    description: text(form, "description"),
  });
  if (!(file instanceof File) || !parsed.success)
    return reply("Invalid upload.", 400);
  const f = parsed.data;
  if (file.size === 0) return reply("The file is empty.", 400);
  if (file.size > MAX_FILE_BYTES)
    return reply("The file is too large. Maximum 4 MB.", 413);

  // Work out what the document belongs to. The client is always derived on the server.
  const kind = documentTarget[f.documentType];
  let t: Target;

  if (kind === "transaction") {
    if (!f.transactionId)
      return reply("Select the payment this document belongs to.", 400);
    const [row] = await db
      .select({
        id: transactions.id,
        type: transactions.type,
        method: transactions.paymentMethod,
        loanId: loans.id,
        clientId: loans.clientId,
        status: loans.status,
        reversedAt: transactions.reversedAt,
      })
      .from(transactions)
      .innerJoin(loans, eq(transactions.loanId, loans.id))
      .where(eq(transactions.id, f.transactionId));
    if (!row) return reply("Payment not found.", 404);
    if (row.reversedAt) return reply("This payment has been reversed.", 400);
    t = {
      clientId: row.clientId,
      loanId: row.loanId,
      transactionId: row.id,
      loanStatus: row.status,
      txType: row.type,
      txMethod: row.method,
    };
  } else if (kind === "loan" || f.loanId) {
    if (!f.loanId)
      return reply("Select the loan this document belongs to.", 400);
    const [loan] = await db
      .select({ id: loans.id, clientId: loans.clientId, status: loans.status })
      .from(loans)
      .where(eq(loans.id, f.loanId));
    if (!loan) return reply("Loan not found.", 404);
    t = {
      clientId: loan.clientId,
      loanId: loan.id,
      transactionId: null,
      loanStatus: loan.status,
    };
  } else {
    if (!f.clientId) return reply("Select the client.", 400);
    const [client] = await db
      .select({ id: clients.id })
      .from(clients)
      .where(eq(clients.id, f.clientId));
    if (!client) return reply("Client not found.", 404);
    t = { clientId: client.id, loanId: null, transactionId: null };
  }

  const problem = checkDocumentTarget(f.documentType, t);
  if (problem) return reply(problem, 400);

  const [existing] = await db
    .select({ n: count() })
    .from(documents)
    .where(eq(documents.clientId, t.clientId));
  if (existing.n >= MAX_DOCS_PER_CLIENT) {
    return reply("This client has reached the document limit.", 400);
  }

  // The real file type is read from the contents. The name and browser-reported type are not trusted.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectFileType(bytes);
  if (!detected)
    return reply("Only PDF, JPG, PNG or WebP files are allowed.", 415);

  const fileName = buildFileName(file.name, detected.ext);
  const key = `/en/clients/${t.clientId}/${t.loanId ?? "client"}/${randomUUID()}.${detected.ext}`;

  try {
    await putObject(key, bytes, detected.mime);
  } catch (error) {
    console.error("Document upload to storage failed:", {
      error,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      key,
      mimeType: detected.mime,
      size: bytes.byteLength,
    });

    return reply("Could not store the file. Please try again.", 502);
  }
  try {
    const id = await db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(documents)
        .values({
          clientId: t.clientId,
          loanId: t.loanId,
          transactionId: t.transactionId,
          documentType: f.documentType,
          storageKey: key,
          fileName,
          mimeType: detected.mime,
          description: f.description || null,
        })
        .returning({ id: documents.id });
      await tx.insert(auditLogs).values({
        entityType: t.loanId ? "loan" : "client",
        entityId: t.loanId ?? t.clientId,
        action: "document.uploaded",
        newValues: {
          documentId: doc.id,
          documentType: f.documentType,
          fileName,
          mimeType: detected.mime,
          sizeBytes: file.size,
          transactionId: t.transactionId,
        },
        performedBy: adminId,
      });
      return doc.id;
    });

    if (t.loanId) revalidatePath(`/en/loans/${t.loanId}`);
    revalidatePath(`/en/clients/${t.clientId}`);
    return NextResponse.json({ ok: true, id, fileName });
  } catch {
    // Do not leave an unrecorded file behind
    await deleteObject(key).catch(() => {});
    console.error("Document record failed");
    return reply("Could not save the document record. Please try again.", 500);
  }
}
