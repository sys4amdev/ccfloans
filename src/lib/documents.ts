// src/lib/documents.ts

import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents, transactions } from "@/lib/db/schema";

export async function getDocuments(filter: {
  loanId?: string;
  clientId?: string;
}) {
  if (!filter.loanId && !filter.clientId)
    throw new Error("getDocuments needs a loanId or clientId");
  return db
    .select({
      id: documents.id,
      documentType: documents.documentType,
      fileName: documents.fileName,
      description: documents.description,
      uploadedAt: documents.uploadedAt,
      loanId: documents.loanId,
      transactionId: documents.transactionId,
      txType: transactions.type,
      txAmount: transactions.amount,
      txDate: transactions.transactionDate,
    })
    .from(documents)
    .leftJoin(transactions, eq(documents.transactionId, transactions.id))
    .where(
      filter.loanId
        ? eq(documents.loanId, filter.loanId)
        : eq(documents.clientId, filter.clientId!),
    )
    .orderBy(desc(documents.uploadedAt))
    .limit(100);
}

export type DocRow = Awaited<ReturnType<typeof getDocuments>>[number];
