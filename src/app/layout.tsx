import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import Header from "@/components/config/header";
import Footer from "@/components/config/footer";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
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
      <html lang="en" className={outfit.variable}>
        <body className="min-h-screen flex flex-col font-sans antialiased">
          <main className="flex-1">{children}</main>
        </body>
      </html>
    </ClerkProvider>
  );
}
