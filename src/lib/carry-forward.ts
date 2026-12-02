// src/lib/carry-forward.ts

import "server-only";
import { and, desc, eq, like } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

// A proposal is stored as an audit event on the original loan.
// The latest "carryforward.*" event decides whether it is pending, cancelled or confirmed.
export const proposalSchema = z.object({
  proposalId: z.uuid(),
  carriedAmount: z.string(),
  interestRate: z.string(),
  interestAmount: z.string(),
  totalDue: z.string(),
  durationDays: z.number(),
  startDate: z.string(),
  dueAt: z.string(),
  reason: z.string(),
});
export type Proposal = z.infer<typeof proposalSchema>;

export type CarryForwardState =
  | { kind: "none" }
  | { kind: "pending"; proposal: Proposal; proposedAt: Date }
  | { kind: "cancelled" }
  | { kind: "confirmed" };

export function stateFromEvent(
  event: { action: string; newValues: unknown; createdAt: Date } | null,
): CarryForwardState {
  if (!event) return { kind: "none" };
  if (event.action === "carryforward.proposed") {
    const p = proposalSchema.safeParse(event.newValues);
    return p.success
      ? { kind: "pending", proposal: p.data, proposedAt: event.createdAt }
      : { kind: "none" };
  }
  if (event.action === "carryforward.cancelled") return { kind: "cancelled" };
  if (event.action === "carryforward.confirmed") return { kind: "confirmed" };
  return { kind: "none" };
}

export async function getCarryForwardState(
  loanId: string,
): Promise<CarryForwardState> {
  const [row] = await db
    .select({
      action: auditLogs.action,
      newValues: auditLogs.newValues,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.entityType, "loan"),
        eq(auditLogs.entityId, loanId),
        like(auditLogs.action, "carryforward.%"),
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(1);
  return stateFromEvent(row ?? null);
}
