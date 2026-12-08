// src/app/(public)/page.tsx

import { Button } from "@/components/ui/button";
import { MoveUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <>
      {/* Pinned background image, behind everything */}

      <div className="pointer-events-none fixed inset-x-0 top-0 z-0">
        <div className="mx-auto h-100 overflow-hidden rounded-2xl sm:h-130">
          <div className="relative h-full w-full">
            <video
              src="/videos/rain-leaves-green-leaves.mp4"
              poster="/images/cute-beeeater-colorful-bird-sitting-on-the-tree-branch-with-blurred-background.jpg"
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
      <section className="relative z-10 flex w-full min-h-[50vh] items-center bg-background">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:pb-20">
          <div className="grid items-end gap-8 lg:grid-cols-2 lg:gap-16">
            {/* Left: brand + headline */}
            <div>
              <p className="text-sm font-medium uppercase tracking-widest text-orange-600">
                <span className="lowercase">ccfloans </span>
                <MoveUpRight /> Capital Crest Finance
              </p>
              <h1 className="mt-8 text-4xl font-bold tracking-tight text-slate-950  sm:text-6xl">
                Loans that support your community
              </h1>
            </div>

            {/* Right: description + CTA */}
            <div className="flex flex-col gap-6 mt-8  sm:gap-8">
              <p className="max-w-prose text-base leading-relaxed text-slate-900 lg:text-xl">
                Clear terms, fair rates and an application you can complete
                online, from wherever you are.
              </p>
              <div>
                <Button
                  nativeButton={false}
                  className="px-4 py-6 sm:w-auto"
                  variant="slide"
                  render={
                    <Link
                      href="/existing-client"
                      className="flex items-center gap-2 text-base sm:text-xl font-normal"
                    >
                      Apply now <MoveUpRight className="size-3 sm:size-5" />
                    </Link>
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 w-full flex items-center min-h-screen bg-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-20">
          <header className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium uppercase tracking-widest text-orange-600">
              About us
            </p>
            <h2 className="mt-8 text-4xl font-bold text-slate-950 sm:text-6xl">
              A local lender, available online
            </h2>
            <p className="mt-8 text-base text-slate-900 sm:mt-12 sm:text-lg  lg:text-xl">
              Competitive rates and straightforward service, without the
              paperwork runaround.
            </p>
          </header>

          <div className="grid grid-cols-1 items-center gap-8 py-10 sm:grid-cols-2 sm:gap-12 sm:py-16">
            <div className="relative aspect-square w-full overflow-hidden">
              <Image
                src="/images/serving-throught-emergency.jpg"
                alt="Financial support for emergency needs"
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <div>
              <h3 className="mb-8 text-4xl font-bold text-slate-950 sm:mb-12  sm:text-6xl">
                We are family- when emergency araises
              </h3>
              <div className="space-y-4 text-base/normal sm:text-lg lg:text-xl leading-relaxed text-slate-900">
                <p>
                  Unexpected costs don&rsquo;t wait for payday. We help people
                  in our community cover urgent expenses with loans that are
                  easy to understand.
                </p>
                <p>
                  Our business grows when our community grows, so we focus on
                  responsible lending and treating every customer fairly.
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
    </>
  );
}
