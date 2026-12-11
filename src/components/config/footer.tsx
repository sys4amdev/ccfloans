// src/components/config/footer.tsx
import { LogIn } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ShareButton } from "./share-button";
import { CookieSettingsButton } from "./cookie-banner";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="relative mt-auto border-t border-slate-200 bg-slate-100">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="grid grid-cols-1 gap-10 py-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-16">
          {/* Brand */}
          <div className="flex flex-col items-center sm:items-start lg:col-span-4">
            <div className="relative h-36 w-36 sm:h-44 sm:w-44 lg:h-52 lg:w-52">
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

          {/* Navigation */}
          <div className="flex flex-col items-center gap-5 sm:items-start lg:col-span-4 lg:pt-5">
            <h3 className="tracking-[0.2em] text-slate-700">Quick Links</h3>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center justify-center gap-x-3 gap-y-3 text-sm font-medium text-slate-600 sm:justify-start"
            >
              <Link
                href="/privacy-policy"
                className="transition-colors hover:text-orange-600"
              >
                Privacy Policy
              </Link>

              <span className="text-slate-300">|</span>

              <CookieSettingsButton />

              <span className="text-slate-300">|</span>

              <Link
                href="/sign-in"
                className="flex items-center gap-2 transition-colors hover:text-orange-600"
              >
                <LogIn className="size-4" />
                Sign In
              </Link>
            </nav>
          </div>

          {/* Company */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-left lg:col-span-4 lg:pt-5">
            <h3 className="tracking-[0.2em] text-slate-700">
              Capital Crest Finance
            </h3>

            <p className="mt-5 max-w-sm text-sm leading-7 text-slate-600">
              ccfloans is operated under Capital Crest Finance. Our commitment
              is to provide responsible and transparent financial services.
            </p>

            <p className="mt-5 text-xs leading-5 text-slate-500">
              &copy; {CURRENT_YEAR} ccfloans under Capital Crest Finance. All
              rights reserved.
            </p>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-300/70 py-6 sm:flex-row">
          {/* Share */}
          <div>
            <ShareButton />
          </div>
        </div>
      </div>

      {/* Brand Accent */}
      <div className="h-1 w-full bg-orange-600" />
    </footer>
  );
};

export default Footer;
