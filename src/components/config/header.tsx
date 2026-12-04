// src/components/config/header.tsx
import Link from "next/link";
import { Button } from "../ui/button";
import { MoveLeft, MoveRight } from "lucide-react";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100  bg-transparent backdrop-blur">
      <div className="w-full mx-auto max-w-7xl h-2 bg-orange-600" />
      <div className="mx-auto flex max-w-7xl items-center justify-between sm:px-5 lg:px-8 py-2">
        {/* LOGO */}
        <Button
          variant="link"
          nativeButton={false}
          className="text-xl sm:text-2xl font-semibold hover:text-emerald-800 text-slate-950"
          render={<Link href="/">ccfloans</Link>}
        />
        <div className="flex flex-row items-center justify-end gap-4">
          <Button
            nativeButton={false}
            variant="outline"
            className=""
            render={
              <Link href="/new-client" className="text-lg  font-semibold">
                Register Today <MoveLeft />
              </Link>
            }
          />
          <Button
            nativeButton={false}
            variant="slide"
            className=""
            render={
              <Link href="/existing-client" className="text-lg font-semibold">
                <span className="h-3 w-3 rounded-full bg-orange-500 animate-ping animation-duration-[2s]" />
                Apply now <MoveRight />
              </Link>
            }
          />
        </div>
      </div>
    </header>
  );
};

export default Header;
