import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import {
  Banknote,
  FileText,
  LayoutDashboard,
  Plus,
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
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Clients", href: "/clients", icon: Users },
  { title: "Loans", href: "/loans", icon: Banknote },
  { title: "New Loan", href: "/new-loan", icon: Plus },
  { title: "Repayments", href: "/repayments", icon: Wallet },
  { title: "Reports", href: "/reports", icon: FileText },
];

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon" className="py-6 bg-slate-300">
      <SidebarHeader className="bg-slate-300 font-black text-emerald-800">
        {/* Show a short logo/icon when collapsed */}
        <span className="hidden text-center text-lg group-data-[collapsible=icon]:block">
          ccfl..
        </span>

        {/* Hide full brand title and subtitle when collapsed to icon mode */}
        <div className="text-2xl sm:text-4xl group-data-[collapsible=icon]:hidden">
          ccfloans
          <p className="text-xl font-extralight">Capital Crest Finance</p>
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
                        <span className="text-lg">{item.title}</span>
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
