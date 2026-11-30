import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/**
 * Call at the top of every admin page, Server Action and Route Handler.
 * Returns the admin's Clerk user ID, or redirects.
 */
export async function requireAdmin(): Promise<string> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const adminId = process.env.ADMIN_CLERK_USER_ID;
  if (!adminId || userId !== adminId) redirect("/access-denied");

  return userId;
}
