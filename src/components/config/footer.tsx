// src/components/config/footer.tsx
import Link from "next/link";

const CURRENT_YEAR = new Date().getFullYear();

const Footer = () => {
  return (
    <footer className="bg-slate-950 px-5 py-14 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="text-2xl font-extrabold">
            CCF<span className="text-emerald-400">Loans</span>
          </Link>

          <p className="mt-2 text-xs text-slate-400">
            Managed by Capital Crest Finance
          </p>

          <p className="mt-5 text-sm leading-7 text-slate-400">
            A Papua New Guinea-owned business built on trust, love and
            confidence.
          </p>
        </div>

        <div>
          <h4 className="font-bold">Quick Links</h4>
          <div className="mt-5 flex flex-col gap-3 text-sm text-slate-400">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/about" className="hover:text-white">
              About Us
            </Link>
            <Link href="/apply" className="hover:text-white">
              Apply for a Loan
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact Us
            </Link>
          </div>
        </div>

        <div>
          <h4 className="font-bold">Our Services</h4>
          <div className="mt-5 flex flex-col gap-3 text-sm text-slate-400">
            <span>Everyday Financial Assistance</span>
            <span>Personal Loan Assistance</span>
            <span>Larger Financing Enquiries</span>
          </div>
        </div>

        <div>
          <h4 className="font-bold">Our Values</h4>
          <div className="mt-5 flex flex-col gap-3 text-sm text-slate-400">
            <span>Trust</span>
            <span>Love</span>
            <span>Confidence</span>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-7">
        <p className="text-center text-xs text-slate-500">
          &copy; {CURRENT_YEAR} CCF Loans. Managed by Capital Crest Finance. All
          rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
