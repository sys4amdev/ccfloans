// src/app/(public)/page.tsx

import { Button } from "@/components/ui/button";
import { HeartHandshake, MoveUpRight, ShieldCheck, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { organizationJsonLd, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Fast Online Personal Loans in PNG | CCFLoans",
  description: site.description,
  path: "",
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <>
      {/* Pinned background image, behind everything */}
      <JsonLd data={organizationJsonLd()} />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-0">
        <div className="mx-auto h-100 overflow-hidden rounded-2xl sm:h-130">
          <div className="relative h-full w-full">
            <video
              src="/videos/rain-leaves-green-leaves.mp4"
              poster="/images/money-falling-on-the-desk.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-bottom"
            />

            {/* Gradient overlay */}
            <div className="absolute inset-0 z-10 rounded-2xl bg-linear-to-t from-emerald-950/60 via-emerald-800/20 to-emerald-800/10" />
          </div>
        </div>
      </div>

      {/* Spacer: same heights as the image, so content starts below it */}
      <div aria-hidden className="h-56 sm:h-72 lg:h-96" />

      {/* Content slides up over the image */}
      <section className="relative z-10 flex pb-12 w-full items-center bg-background">
        <div className="mx-auto w-full max-w-6xl px-4">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            {/* Left: Brand + Headline */}
            <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <div className="relative flex h-40 w-40 items-center justify-center sm:h-56 sm:w-56 lg:h-64 lg:w-64">
                <Image
                  src="/bg-removed-white-logo.png"
                  alt="Capital Crest Finance logo"
                  fill
                  priority
                  sizes="(max-width: 640px) 136px, 224px"
                  className="object-contain"
                />
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Loans that support our Families
              </h1>
              <p className="text-base sm:text-lg mb-1">
                Financial support when life doesn&apos;t go according to plan.
              </p>
            </div>

            {/* Right: Description + CTA */}
            <div className="mt-2 flex flex-col items-center gap-6 text-center sm:gap-8 lg:items-start lg:text-left">
              <p className="max-w-prose text-base leading-relaxed text-slate-900 lg:text-xl">
                Life can bring unexpected expenses. When it does, we&apos;re
                here to help.
              </p>
              <p className="max-w-prose text-base leading-relaxed text-slate-900 lg:text-xl">
                We offer accessible financial support with clear loan terms,
                transparent interest rates and a simple application process.
              </p>

              <Button
                nativeButton={false}
                className="px-4 py-6 sm:w-auto"
                variant="slide"
                render={
                  <Link
                    href="/existing-client"
                    className="flex items-center gap-2 text-base font-normal sm:text-xl"
                  >
                    Apply now
                    <MoveUpRight className="size-3 sm:size-5" />
                  </Link>
                }
              />
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 w-full flex items-center min-h-screen bg-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-20">
          <header className="mx-auto max-w-2xl text-center mb-12 sm:mb-18">
            <p className="text-sm font-medium uppercase tracking-widest text-orange-600">
              About us
            </p>
            <h2 className="mt-8 text-4xl font-bold text-slate-950 sm:text-6xl">
              A local lender, here for our community.
            </h2>
            <p className="mt-8 text-base text-slate-900 sm:mt-12 sm:text-lg  lg:text-xl">
              Proudly serving our community with accessible financial support,
              and a commitment to responsible lending.
            </p>
          </header>

          <div className="grid grid-cols-1 items-center gap-8 py-10 sm:grid-cols-2 sm:gap-12 sm:py-16">
            <div className="relative aspect-4/5 w-full overflow-hidden">
              <Image
                src="/images/serving-throught-emergency.jpg"
                alt="Financial support for emergency needs"
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <div>
              <p className="text-sm font-medium uppercase tracking-widest text-orange-600 mb-8">
                Our commitment.
              </p>
              <h3 className="mb-8 text-4xl font-bold text-slate-950 sm:mb-12  sm:text-6xl">
                Family comes first.
              </h3>
              <div className="space-y-4 text-base/normal sm:text-lg lg:text-xl leading-relaxed text-slate-900">
                <p>
                  At Capital Crest Finance, we believe in treating every
                  customer with respect, explaining our loan terms clearly and
                  providing financial support responsibly. Your trust matters to
                  us, and we&apos;re committed to serving our community with
                  honesty and care.
                </p>
                <p className="max-w-prose text-base leading-relaxed text-slate-900 lg:text-xl">
                  Our goal is to make borrowing straightforward, responsible and
                  convenient, so you can manage life&apos;s unexpected expenses
                  with greater confidence.
                </p>
                <div className="py-6 sm:py-12">
                  <Button
                    nativeButton={false}
                    className="px-6 py-6 sm:w-auto"
                    variant="slide"
                    render={
                      <Link
                        href="/new-client"
                        className="flex items-center gap-2 text-base sm:text-xl font-normal"
                      >
                        Register Today
                        <MoveUpRight className="size-3 sm:size-5" />
                      </Link>
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 flex py-12 sm:py-24 w-full items-center bg-slate-50 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          {/* Introduction */}
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-8 text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
              What We Stand For
            </p>

            <div className="">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-6">
                <h2 className="text-4xl font-bold leading-none tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
                  Your
                </h2>

                <h2 className="flex flex-col text-4xl font-bold leading-[0.95] tracking-tight  lg:text-7xl">
                  <span className="text-emerald-800">Needs</span>
                  <span>Trust</span>
                  <span className="text-orange-600">Family</span>
                </h2>

                <h2 className="text-4xl font-bold leading-none tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
                  Matters
                </h2>
              </div>
            </div>

            <p className="mt-5 text-base leading-relaxed sm:text-xl text-slate-900">
              We believe in making financial support simple, transparent, and
              accessible while treating every customer with care and respect.
            </p>
          </div>

          <div className="mt-14 grid gap-3 md:grid-cols-3">
            {[
              {
                number: "01 / CARE",
                title: "People comes first.",
                description: "We treat everyone with dignity and respect.",
                icon: HeartHandshake,
                style: "bg-emerald-800/80 text-white border border-slate-200",
                muted: "text-slate-50",
                accent: "text-slate-950",
              },
              {
                number: "02 / TRUST",
                title: "Honesty matters.",
                description:
                  "Clear loan terms, honest communication and no unnecessary surprises.",
                icon: ShieldCheck,
                style: "bg-orange-600/80 text-white",
                muted: "text-orange-50",
                accent: "text-white",
              },
              {
                number: "03 / COMMUNITY",
                title: "Together we grow.",
                description:
                  "Supporting our community through responsible and accessible lending.",
                icon: Users,
                style: "bg-slate-900/80 text-white",
                muted: "text-slate-300",
                accent: "text-orange-500",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.number}
                  className={`flex min-h-64 flex-col justify-between rounded-xl p-7 sm:p-8 ${item.style}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold tracking-widest ${item.accent}`}
                    >
                      {item.number}
                    </span>
                    <Icon className={`size-6 ${item.accent}`} />
                  </div>

                  <div className="py-4">
                    <h2 className="heading-h2 text-white!">{item.title}</h2>
                    <p className={`mt-3 text-base  leading-7 ${item.muted}`}>
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
