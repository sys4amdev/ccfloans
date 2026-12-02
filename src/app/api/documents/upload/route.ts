// src/app/api/documents/upload/route.ts

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs, documents, loans } from "@/lib/db/schema";
import { getAdminId } from "@/lib/auth";
import { buildFileName, detectFileType, MAX_FILE_BYTES } from "@/lib/files";
import { deleteObject, putObject } from "@/lib/storage";

//export const runtime = "nodejs";

const reply = (error: string, status: number) =>
  NextResponse.json({ ok: false, error }, { status });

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
  const loanId = z.uuid().safeParse(form.get("loanId"));
  if (!(file instanceof File) || !loanId.success)
    return reply("Invalid upload.", 400);
  if (form.get("documentType") !== "Carry-forward Agreement") {
    return reply("This type of document cannot be uploaded yet.", 400);
  }
  if (file.size === 0) return reply("The file is empty.", 400);
  if (file.size > MAX_FILE_BYTES)
    return reply("The file is too large. Maximum 4 MB.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectFileType(bytes);
  if (!detected)
    return reply("Only PDF, JPG, PNG or WebP files are allowed.", 415);

  const [loan] = await db
    .select({ id: loans.id, clientId: loans.clientId, status: loans.status })
    .from(loans)
    .where(eq(loans.id, loanId.data));
  if (!loan) return reply("Loan not found.", 404);
  if (loan.status !== "Active" && loan.status !== "Overdue") {
    return reply("Evidence can only be added while the loan is open.", 400);
  }

  const fileName = buildFileName(file.name, detected.ext);
  const key = `clients/${loan.clientId}/loans/${loan.id}/${randomUUID()}.${detected.ext}`;

  try {
    await putObject(key, bytes, detected.mime);
  } catch {
    console.error("Document upload to storage failed");
    return reply("Could not store the file. Please try again.", 502);
  }

  try {
    const id = await db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(documents)
        .values({
          clientId: loan.clientId,
          loanId: loan.id,
          documentType: "Carry-forward Agreement",
          storageKey: key,
          fileName,
          mimeType: detected.mime,
          description: "Client approval evidence for carry-forward",
        })
        .returning({ id: documents.id });
      await tx.insert(auditLogs).values({
        entityType: "loan",
        entityId: loan.id,
        action: "document.uploaded",
        newValues: {
          documentId: doc.id,
          documentType: "Carry-forward Agreement",
          fileName,
          mimeType: detected.mime,
          sizeBytes: file.size,
        },
        performedBy: adminId,
      });
      return doc.id;
    });
    return NextResponse.json({ ok: true, id, fileName });
  } catch {
    // Do not leave an unrecorded file behind
    await deleteObject(key).catch(() => {});
    console.error("Document record failed");
    return reply("Could not save the document record. Please try again.", 500);
  }
}
