// src/app/api/documents/[id]/route.ts

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs, documents } from "@/lib/db/schema";
import { getAdminId } from "@/lib/auth";
import { signedDownloadUrl } from "@/lib/storage";

//export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const adminId = await getAdminId();
  if (!adminId) return new NextResponse("Not authorized", { status: 403 });

  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new NextResponse("Not found", { status: 404 });

  const [doc] = await db.select().from(documents).where(eq(documents.id, id));
  if (!doc) return new NextResponse("Not found", { status: 404 });

  try {
    const url = await signedDownloadUrl(
      doc.storageKey,
      doc.fileName,
      doc.mimeType,
    );
    await db.insert(auditLogs).values({
      entityType: "document",
      entityId: doc.id,
      action: "document.viewed",
      performedBy: adminId,
    });
    return NextResponse.redirect(url, {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    console.error("Document link failed");
    return new NextResponse("Could not open the file", { status: 502 });
  }
}
