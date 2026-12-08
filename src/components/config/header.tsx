// src/components/config/header.tsx
import Link from "next/link";
import { Button } from "../ui/button";
import NavLink from "./nav-links";
import MobileNav from "./mobile-nav";
import UtilityBar from "./utility-bar";

const PHONE = "+675 7976 0968"; // replace
const NAV = [
  { href: "/", label: "Home" },
  { href: "/contact-us", label: "Contact us" },
];

const Header = () => {
  return (
    <header className="sticky top-0 z-50  bg-orange-200 backdrop-blur supports-backdrop-filter:bg-white/50">
      {/* Utility bar: desktop only */}
      <div className="hidden bg-slate-800 text-xs text-slate-100 md:block">
        <UtilityBar phone={PHONE} />
      </div>

      {/* Main bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-5 lg:px-8">
        <Link
          href="/"
          className="shrink-0 font-heading text-3xl font-bold tracking-tight text-slate-900 lg:text-4xl"
        >
          ccf<span className="text-emerald-800">loans</span>
        </Link>

        <nav aria-label="Main" className="hidden md:flex items-center gap-7">
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/new-client"
            className="hidden text-sm font-semibold text-slate-700 hover:text-slate-900 md:block"
          >
            Register
          </Link>

          <Button
            nativeButton={false}
            variant="slide"
            render={<Link href="/existing-client">Apply now</Link>}
          />

          <MobileNav items={NAV} phone={PHONE} />
        </div>
      </div>
    </header>
  );
};

export default Header;
