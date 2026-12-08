// src/components/config/nav-link.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
};

export default function NavLink({ href, children, className, onClick }: Props) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative py-1 text-base font-medium text-slate-900 transition-colors hover:text-slate-900",
        "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:bg-orange-600 after:transition-transform hover:after:scale-x-100",
        active && "text-slate-900 after:scale-x-100",
        className,
      )}
    >
      {children}
    </Link>
  );
}
