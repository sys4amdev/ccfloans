// src/components/app-sidebar.tsx

"use client";

import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import {
  Banknote,
  FileText,
  HomeIcon,
  LayoutDashboard,
  Plus,
  Settings2,
  Users,
  Wallet,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const items = [
  { title: "Dashboard", href: "/en", icon: LayoutDashboard },
  { title: "Clients", href: "/en/clients", icon: Users },
  { title: "Loans", href: "/en/loans", icon: Banknote },
  { title: "New Loan", href: "/en/new-loan", icon: Plus },
  { title: "Repayments", href: "/en/repayments", icon: Wallet },
  { title: "Reports", href: "/en/reports", icon: FileText },
  { title: "Setup", href: "/en/setup", icon: Settings2 },
];

export function AppSidebar() {
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-slate-200 bg-slate-100 py-4"
    >
      {/* Brand Header */}
      <SidebarHeader className="bg-slate-100 px-4 pb-5 pt-2 text-emerald-900 group-data-[collapsible=icon]:px-2">
        {/* Collapsed Logo */}
        <div className="hidden items-center justify-center group-data-[collapsible=icon]:flex">
          <div className="flex size-9 items-center justify-center rounded-full bg-emerald-800 text-white">
            <HomeIcon className="size-4" />
          </div>
        </div>

        {/* Expanded Brand */}
        <div className="min-w-0 group-data-[collapsible=icon]:hidden">
          <div className="text-3xl/snug sm:text-5xl/tight font-bold font-heading">
            ccfloans
          </div>
          <p className="text-xs font-medium tracking-wide text-slate-500">
            Capital Crest Finance
          </p>
        </div>
      </SidebarHeader>

      {/* Navigation */}
      <SidebarContent className="bg-slate-100 px-2">
        <SidebarGroup className="p-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    className="h-11 rounded-lg px-3 text-slate-700 transition-colors hover:bg-emerald-100 hover:text-emerald-900 data-[active=true]:bg-emerald-800 data-[active=true]:font-semibold data-[active=true]:text-white group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                    render={
                      <Link
                        href={item.href}
                        onClick={() => setOpenMobile(false)}
                        className="flex w-full min-w-0 items-center gap-3"
                      >
                        <item.icon className="size-5 shrink-0" />
                        <span className="truncate text-sm font-medium group-data-[collapsible=icon]:hidden">
                          {item.title}
                        </span>
                      </Link>
                    }
                  />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* User Profile */}
      <SidebarFooter className="border-t border-slate-200 bg-slate-100 p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2">
        <UserButton />
      </SidebarFooter>
    </Sidebar>
  );
}
