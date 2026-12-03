// src/app/(dashboard)/layout.tsx

import { requireAdmin } from "@/lib/auth";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

export const instant = false;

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
      <main className="flex-1 py-6">{children}</main>
    </SidebarProvider>
  );
}
