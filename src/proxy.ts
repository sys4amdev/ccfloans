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

const protectedPrefixes = ["/en", "/actions", "/api"];

const isPublicRoute = (pathname: string) =>
  publicRoutes.some((route) => {
    if (route === "/") return pathname === "/";
    return pathname === route || pathname.startsWith(`${route}/`);
  });

const isProtectedRoute = (pathname: string) =>
  protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

export default clerkMiddleware(async (auth, req: NextRequest) => {
  const { pathname } = req.nextUrl;

  // Explicitly allow public pages
  if (isPublicRoute(pathname)) {
    return;
  }

  // Protect dashboard, server actions and API endpoints
  if (isProtectedRoute(pathname)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
