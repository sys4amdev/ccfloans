import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

const publicRoutes = [
  "/",
  "/sign-in",
  "/apply-for-loan",
  "/new-client",
  "/existing-client",
  "/privacy-policy",
];

const isPublicRoute = (pathname: string) => {
  return (
    publicRoutes.some((route) => {
      if (route === "/") return pathname === "/";
      return pathname === route || pathname.startsWith(`${route}/`);
    }) || pathname.startsWith("/dashboard")
  );
};

export default clerkMiddleware(async (auth, req: NextRequest) => {
  if (!isPublicRoute(req.nextUrl.pathname)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Match all routes except Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",

    // Always run for API and TRPC routes
    "/(api|trpc)(.*)",
  ],
};
