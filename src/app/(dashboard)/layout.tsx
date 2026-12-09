// src/app/(dashboard)/layout.tsx

import { requireAdmin } from "@/lib/auth";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

export const instant = false;

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in", // use "Access denied" on that page, "Admin" in the dashboard layout
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return (
    <SidebarProvider className="p-4">
      <AppSidebar />
      <SidebarTrigger />
      <main className="min-h-screen w-full min-w-0 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
    </SidebarProvider>
  );
}
