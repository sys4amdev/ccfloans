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
  return (
    <Sidebar collapsible="icon" className="py-6 bg-slate-300">
      <SidebarHeader className="bg-slate-300 font-black text-emerald-800">
        {/* Show a short logo/icon when collapsed */}
        <span className="hidden text-center  group-data-[collapsible=icon]:block">
          <HomeIcon />
        </span>

        {/* Hide full brand title and subtitle when collapsed to icon mode */}
        <div className="text-xl sm:text-2xl group-data-[collapsible=icon]:hidden">
          ccfloans
          <p className="text-lg font-extralight">Capital Crest Finance</p>
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-slate-300">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    render={
                      <Link href={item.href}>
                        <item.icon className="shrink-0 text-emerald-800" />
                        <span className="text-sm">{item.title}</span>
                      </Link>
                    }
                  />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="bg-slate-300 p-4 group-data-[collapsible=icon]:p-2">
        <UserButton />
      </SidebarFooter>
    </Sidebar>
  );
}
