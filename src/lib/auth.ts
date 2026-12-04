import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * Call at the top of every admin page, Server Action and Route Handler.
 * Returns the admin's Clerk user ID, or redirects.
 */
export async function requireAdmin(): Promise<string> {
  await connection();

  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const adminId = process.env.ADMIN_CLERK_USER_ID;
  if (!adminId || userId !== adminId) redirect("/access-denied");

  return userId;
}

export async function getAdminId(): Promise<string | null> {
  const { userId } = await auth();
  const adminId = process.env.ADMIN_CLERK_USER_ID;
  return userId && adminId && userId === adminId ? userId : null;
}
