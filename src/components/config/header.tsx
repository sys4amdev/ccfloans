// src/components/config/header.tsx
import Link from "next/link";
import { Button } from "../ui/button";
import { MoveRight } from "lucide-react";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur">
      <div className="w-full mx-auto max-w-7xl h-2 bg-orange-600" />
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between sm:px-5 lg:px-8">
        {/* LOGO */}
        <Button
          variant="link"
          nativeButton={false}
          className="text-2xl sm:text-4xl font-semibold hover:text-orange-600 text-slate-900"
          render={<Link href="/">ccfloans</Link>}
        />
        <div className="flex flex-row items-center justify-end gap-4">
          <Button
            nativeButton={false}
            variant="slide"
            className="px-4 py-6"
            render={
              <Link
                href="/apply-for-loan"
                className="text-lg sm:text-xl font-semibold"
              >
                <span className="h-3 w-3 rounded-full bg-orange-500 animate-ping animation-duration-[2s]" />
                Apply for a loan <MoveRight />
              </Link>
            }
          />
        </div>
      </div>
    </header>
  );
};

export default Header;
