// src/components/config/footer.tsx
import Link from "next/link";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer>
      <div className="border-t border-slate-300 px-4 mx-auto max-w-7xl py-8 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-12 text-slate-700 text-xs sm:text-sm">
          <div className="flex flex-row items-top justify-between">
            <Link href="/privacy-policy">Privicy policy</Link> |
            <Link href="/privacy-policy">Terms and conditions</Link> |
            <Link href="/privacy-policy">Cookies</Link> |
            <Link href="/apply-for-loan">Apply now</Link>{" "}
          </div>

          <div className="mx-auto max-w-md">
            <p>
              ccfloans under Capital Crest Finance is an extra-ordinary loan
              provider with lowest interest rates.
            </p>
            <p className="mt-2">
              &copy;{CURRENT_YEAR} ccfloans under Capital Crest Finance. All
              rights reserved.
            </p>
          </div>
        </div>
      </div>
      <div className="w-full mx-auto max-w-7xl h-2 bg-orange-600" />
    </footer>
  );
};

export default Footer;
