import type { Metadata } from "next";
import { Outfit, Bebas_Neue } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { Analytics } from "@vercel/analytics/next";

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
  title: "CCF Loans",
  description: "Personal Loan Application",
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
          <main className="flex-1">
            {children}
            <Analytics />
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}
