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
    <Sidebar>
      <SidebarHeader className="p-4 text-lg font-semibold">
        CCFLoans
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={
                      <Link href={item.href}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    }
                  />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4">
        <UserButton />
      </SidebarFooter>
    </Sidebar>
  );
}
