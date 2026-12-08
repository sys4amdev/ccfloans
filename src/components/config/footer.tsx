// src/components/config/footer.tsx
import { LogIn } from "lucide-react";
import Link from "next/link";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="mt-auto border-t-2">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
        <div className="grid grid-cols-1 gap-6 text-xs text-slate-700 sm:grid-cols-2 sm:gap-12 sm:text-sm">
          <nav className="flex flex-wrap items-start gap-x-3 gap-y-2">
            <Link href="/privacy-policy">Privacy policy</Link>
            <span className="text-slate-400">|</span>
            <Link href="/privacy-policy">Terms and conditions</Link>
            <span className="text-slate-400">|</span>
            <Link href="/privacy-policy">Cookies</Link>
            <span className="text-slate-400">|</span>
            <Link
              href="/sign-in"
              className="flex gap-2 items-center justify-center"
            >
              <LogIn className="size-3" />
              Sign-in
            </Link>
          </nav>

          <div className="sm:mx-auto sm:max-w-md">
            <p>
              ccfloans under Capital Crest Finance is an extra-ordinary loan
              provider with lowest interest rates.
            </p>
            <p className="mt-2 ">
              &copy;{CURRENT_YEAR} ccfloans under Capital Crest Finance. All
              rights reserved.
            </p>
          </div>
        </div>
      </div>
      <div className="mx-auto h-2 w-full max-w-7xl bg-orange-600" />
    </footer>
  );
};

export default Footer;
