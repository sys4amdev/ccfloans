import type { Metadata } from "next";
import { Outfit, Bebas_Neue } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { Analytics } from "@vercel/analytics/next";
import { isProduction, site } from "@/lib/site";
import { Suspense } from "react";
import { CookieBanner } from "@/components/config/cookie-banner";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const oranienbaum = Bebas_Neue({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal"], // optional
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | Online Personal Loan Application in PNG`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  formatDetection: { telephone: false },
  keywords: [
    "personal loan apply online PNG",
    "online loan Papua New Guinea",
    "CCFLoans",
    "Capital Crest Finance",
    "personal loan PNG",
  ],
  // Previews and local builds are never indexed
  robots: {
    index: isProduction,
    follow: isProduction,
  },
  // After you add the site in Google Search Console, put the code in this variable (optional)
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${outfit.variable} ${oranienbaum.variable}`}>
        <body className="min-h-screen flex flex-col font-body antialiased">
          <main className="flex-1">{children}</main>

          <Analytics />
          <Suspense fallback={null}>
            <CookieBanner />
          </Suspense>
        </body>
      </html>
    </ClerkProvider>
  );
}
