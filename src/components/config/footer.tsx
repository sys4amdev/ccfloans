// src/components/config/footer.tsx
import { LogIn } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ShareButton } from "./share-button";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="relative mt-auto border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-12">
          {/* Brand */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-left lg:col-span-4">
            <div className="relative h-40 w-80">
              <Image
                src="/bg-removed-white-logo.png"
                alt="Capital Crest Finance"
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-contain"
              />
            </div>
          </div>

          {/* Navigation */}
          <div className="flex flex-col items-center gap-4 sm:items-start lg:col-span-4 lg:pt-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Quick Links
            </h3>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-3 text-sm text-slate-800 sm:items-start"
            >
              <Link
                href="/privacy-policy"
                className="transition-colors hover:text-emerald-800"
              >
                Privacy Policy
              </Link>
              |
              <Link
                href="/cookies"
                className="transition-colors hover:text-emerald-800"
              >
                Cookie Policy
              </Link>
              |
              <Link
                href="/sign-in"
                className="flex items-center gap-2 transition-colors hover:text-emerald-800"
              >
                <LogIn className="size-4" />
                Sign In
              </Link>
            </nav>
          </div>

          {/* Company */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-left lg:col-span-4 lg:pt-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Capital Crest Finance
            </h3>

            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-800">
              ccfloans is operated under Capital Crest Finance. Our commitment
              is to provide responsible and transparent financial services.
            </p>
            <p className="mt-4 text-xs text-slate-500">
              &copy; {CURRENT_YEAR} ccfloans under Capital Crest Finance. All
              rights reserved.
            </p>
          </div>
        </div>

        {/* Bottom Footer */}

        {/* Share */}
        <div className="mt-5">
          <ShareButton />
        </div>
      </div>

      {/* Brand Accent */}
      <div className="h-1 w-full bg-orange-600" />
    </footer>
  );
};

export default Footer;
