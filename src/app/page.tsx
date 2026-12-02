import Footer from "@/components/config/footer";
import Header from "@/components/config/header";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <>
      <Header />
      <section className="mb-4 w-full">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="relative h-56 w-full overflow-hidden sm:h-72 lg:h-96">
            <Image
              src="/images/financial-cash.jpg"
              alt="Financial assistance"
              fill
              priority
              sizes="(min-width: 1280px) 1216px, 100vw"
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>

      <section className="w-full mb-4">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
            {/* Left: heading */}
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                cff loans
              </h1>
              <p className="mt-4 sm:mt-6 text-lg sm:text-xl font-light text-slate-900">
                Capital Crest Finance
              </p>
            </div>

            {/* Right: description + CTA */}
            <div className="flex flex-col gap-6 sm:gap-8">
              <p className="text-lg leading-relaxed text-slate-500 sm:text-xl lg:text-2xl">
                Empowering communities through economic growth and creating
                opportunities for everyone.
              </p>

              <div>
                <Button
                  nativeButton={false}
                  className="w-full px-6 py-6 sm:w-auto"
                  variant="slide"
                  render={
                    <Link
                      href="/apply-for-loan"
                      className="flex  text-xl font-semibold"
                    >
                      Apply for a Loan <ArrowUpRight className="size-5" />
                    </Link>
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
