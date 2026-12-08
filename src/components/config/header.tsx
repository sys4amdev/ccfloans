// src/components/config/header.tsx
import Link from "next/link";
import { Button } from "../ui/button";
import { MoveUpRight, UserRoundPlus } from "lucide-react";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-orange-50 backdrop-blur">
      <div className="mx-auto h-2 w-full max-w-7xl bg-orange-600" />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:gap-4 sm:px-5 lg:px-8">
        {/* LOGO */}
        <Button
          variant="link"
          nativeButton={false}
          className="shrink-0 px-0 font-heading text-5xl font-semibold text-slate-900 hover:text-emerald-800 sm:text-6xl"
          render={<Link href="/">ccfloans</Link>}
        />

        <div className="flex shrink-0 flex-row items-center justify-end gap-2 sm:gap-4">
          {/* Register: icon-only on mobile, full label from sm up */}
          <Link
            href="/new-client"
            aria-label="Register"
            className="flex flex-col items-center justify-center text-sm font-semibold"
          >
            <UserRoundPlus className="size-4 sm:ml-1" />
            <span>Register</span>
          </Link>

          <Button
            nativeButton={false}
            variant="slide"
            render={
              <Link
                href="/existing-client"
                className="flex items-center gap-1.5 text-sm font-semibold sm:text-lg"
              >
                <MoveUpRight className="size-4 shrink-0 sm:size-5" />
                <span className="whitespace-nowrap text-sm">Apply now</span>
              </Link>
            }
          />
        </div>
      </div>
    </header>
  );
};

export default Header;
