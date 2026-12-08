// src/components/config/mobile-nav.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, MessageCircle } from "lucide-react";
import { Button } from "../ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../ui/sheet";
import NavLink from "./nav-links";

type Props = { items: { href: string; label: string }[]; phone: string };

export default function MobileNav({ items, phone }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            className="md:hidden"
          />
        }
      >
        <Menu className="size-6" />
      </SheetTrigger>

      <SheetContent side="right" className="w-[85%] max-w-sm bg-orange-50">
        <SheetHeader>
          <SheetTitle className="font-heading text-6xl">
            ccf<span className="text-emerald-800">loans</span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Site navigation
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex flex-col px-4">
          {items.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              onClick={close}
              className="border-b border-orange-200/70 py-4 text-xl after:hidden"
            >
              {item.label}
            </NavLink>
          ))}
          <Link
            href="/existing-client"
            onClick={close}
            className="border-b border-orange-200/70 py-4 text-xl font-medium text-slate-600"
          >
            Apply Now
          </Link>
        </nav>

        <SheetFooter className="mt-auto gap-3">
          <Button
            nativeButton={false}
            size="lg"
            className="w-full"
            render={
              <Link href="/new-client" onClick={close}>
                Register
              </Link>
            }
          />
          <Button
            nativeButton={false}
            variant="outline"
            size="lg"
            className="w-full"
            render={
              <a
                href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                  "Hi, I'd like to enquire about a loan.",
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="size-4" /> WhatsApp us
              </a>
            }
          />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
