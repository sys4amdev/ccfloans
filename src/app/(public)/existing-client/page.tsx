// src/app/(public)/apply-for-loan/page.tsx

import { ExistingClientForm } from "@/components/forms/existing-applicant-form";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { MoveLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Personal Online loan with lowers Interest Rate",
  description:
    "Already a CCFLoans client? Request your next loan online by entering your name and account number. Our team will review it and contact you.",
  path: "/existing-client",
  // index: false,   // uncomment to keep this page out of search results
});

const LoanPage = () => {
  return (
    <>
      <div className="bg-emerald-800  ">
        <div className="max-w-7xl mx-auto text-white font-extrabold py-3 px-4 mb-6">
          <h1 className="text-3xl sm:text-5xl">Existing Customer Form</h1>
        </div>
      </div>
      <div className="max-w-7xl bg-background mx-auto flex flex-col min-h-screen">
        <section className="flex flex-col items-start justify-start gap-4 px-4">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>
                  Home{" "}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />

              <BreadcrumbItem>
                <BreadcrumbPage>Apply now</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex flex-col py-3 items-start justify-center">
            <Link
              href="/new-client"
              className="shrink-0 text-sm font-medium text-orange-600 transition-colors hover:text-orange-700"
            >
              New customer? Register here
              <MoveLeft className="ml-1 inline size-3.5" />
            </Link>
          </div>
        </section>
        <div className="grid grid-cols-1 sm:grid-cols-5 px-2 gap-4 sm:gap-12">
          <section className="sm:col-span-3 px-4 border border-slate-200 py-4">
            <ExistingClientForm />
          </section>
          <section className="px-4 py-6 sm:col-span-2">
            {/* Security notice */}
            <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-600" />

              <p className="text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-800">
                  Your security matters.
                </span>{" "}
                Never enter your PIN, internet banking password, card security
                code or one-time code. We will never ask for these.
              </p>
            </div>
            <div className="relative h-150 space-y-6 mt-5">
              <video
                className="absolute inset-0 h-full w-full object-cover object-center rounded-xl"
                src="/videos/rain-house-rain.mp4"
                poster="/images/cute-beeeater-colorful-bird-sitting-on-the-tree-branch-with-blurred-background.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Cute beeeater colorful bird sitting on the tree branch with blurred background"
              />
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default LoanPage;
