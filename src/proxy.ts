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

// Anything under these prefixes requires a signed-in user.
const protectedPrefixes = ["/en"];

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

  if (isProtectedRoute(pathname)) {
    await auth.protect(); // signed-out → /sign-in ; signed-in w/ unmet checks → 404
  }
  // Everything else (public routes AND unknown paths) passes through.
  // Unknown paths render not-found.tsx naturally.
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
