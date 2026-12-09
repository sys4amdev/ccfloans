// src/components/config/footer.tsx
import { LogIn } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
          {/* Brand */}
          <div className="flex flex-col items-center justify-start">
            <div className="relative h-34 w-34 sm:h-56 sm:w-56">
              <Image
                src="/bg-removed-white-logo.png"
                alt="Capital Crest Finance logo"
                fill
                priority
                sizes="(max-width: 640px) 136px, 224px"
                className="object-contain"
              />
            </div>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col items-center gap-4 sm:items-start lg:pt-4">
            <h3 className="heading-h2">Quick Links</h3>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap justify-center gap-x-4 gap-y-3 text-sm text-slate-600 sm:justify-start"
            >
              <Link
                href="/privacy-policy"
                className="transition-colors hover:text-emerald-800"
              >
                Privacy Policy
              </Link>
              |
              <Link
                href="/terms-and-conditions"
                className="transition-colors hover:text-emerald-800"
              >
                Terms & Conditions
              </Link>
              |
              <Link
                href="/cookies"
                className="transition-colors hover:text-emerald-800"
              >
                Cookies
              </Link>
              |
              <Link
                href="/sign-in"
                className="flex items-center gap-2 transition-colors hover:text-emerald-800"
              >
                <LogIn className="size-4" />
                Sign in
              </Link>
            </nav>
          </div>

          {/* Copyright */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-left lg:pt-4">
            <h3 className="heading-h2">Capital Crest Finance</h3>

            <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-600 sm:text-sm">
              Providing financial solutions with clear terms and transparent
              lending practices.
            </p>

            <p className="mt-4 text-xs text-slate-500">
              &copy; {CURRENT_YEAR} ccfloans. All rights reserved.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Accent */}
      <div className="h-1.5 w-full bg-orange-600" />
    </footer>
  );
};

export default Footer;
