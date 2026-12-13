// src/app/contact-us/page.tsx

import { Mail, MessageCircle, MoveUpRight, Phone } from "lucide-react";

import { JsonLd } from "@/components/json-ld";
import { contactPageJsonLd, organizationJsonLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Apply for Personal Loan Online | Contact us",
  description:
    "Contact CCFLoans in Papua New Guinea. Find our phone, email and address, or send us your questions about applying for a loan.",
  path: "/contact-us",
});

const PHONE = "+675 7976 0798";
const EMAIL = "info@ccfloans.com";
const WHATSAPP = "+675 7976 0968";

const digits = (value: string) => value.replace(/\D/g, "");

const contacts = [
  {
    label: "Call us",
    value: PHONE,
    href: `tel:${PHONE.replace(/\s/g, "")}`,
    icon: Phone,
  },
  {
    label: "Email us",
    value: EMAIL,
    href: `mailto:${EMAIL}`,
    icon: Mail,
  },
];

export default function ContactUsPage() {
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={contactPageJsonLd()} />
      <div className="bg-emerald-800  ">
        <div className="max-w-3xl mx-auto text-white font-extrabold py-6 px-4 mb-6">
          <h1 className="text-3xl sm:text-5xl flex">
            Let&apos;s talk.
            <span className="block font-normal ml-2">
              We&apos;re here to help.
            </span>
          </h1>
        </div>
      </div>
      <main className="bg-background pb-6 sm:pb-16">
        <section className="mx-auto max-w-3xl px-5 sm:px-6">
          {/* Introduction */}
          <div className="max-w-xl">
            <h1 className="mt-4 font-heading text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl"></h1>

            <p className="mt-5 text-base/snug sm:text-xl leading-7 text-slate-900">
              Should you have a question about our loans or need assistance,
              reach out through any of the channels below. Our team will assist.
            </p>
          </div>

          {/* Primary contact */}
          <a
            href={`https://wa.me/${digits(WHATSAPP)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-10 flex items-center rounded-2xl justify-between gap-4 bg-slate-200 p-5 transition-colors hover:bg-emerald-800 sm:p-7"
          >
            <div className="flex items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-white transition-colors group-hover:bg-white group-hover:text-emerald-800">
                <MessageCircle className="size-6" />
              </div>

              <div>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 transition-colors group-hover:text-white">
                  WhatsApp Chat with us
                </h2>
                <p className="mt-1 text-lg/normal sm:text-xl/tight text-slate-600 transition-colors group-hover:text-emerald-100">
                  The easiest way to reach our team.
                </p>
              </div>
            </div>

            <MoveUpRight className="size-5 shrink-0 text-orange-600 transition-all group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-white" />
          </a>

          {/* Other contact methods */}
          <div className="mt-12">
            <h2 className="font-heading text-lg sm:text-2xl font-bold text-slate-900">
              Other ways to reach us
            </h2>

            <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
              {contacts.map(({ label, value, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  className="group flex items-center justify-between gap-4 py-6"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-300 text-slate-700 transition-colors group-hover:bg-emerald-800 group-hover:text-white">
                      <Icon className="size-5" />
                    </div>

                    <div>
                      <h3 className="font-semibold text-lg sm:text-2xl text-slate-900">
                        {label}
                      </h3>
                      <p className="mt-1 text-base/relaxed sm:text-xl/snug text-slate-500">
                        {value}
                      </p>
                    </div>
                  </div>

                  <MoveUpRight className="size-5 text-slate-600 transition-colors group-hover:text-orange-600" />
                </a>
              ))}
            </div>
          </div>

          {/* Closing reassurance */}
          <div className="mt-10 bg-accent px-4 py-6 flex  items-start gap-3">
            <div className="mt-0.5 text-emerald-800">
              <MessageCircle className="size-5" />
            </div>
            <div>
              <p className="text-sm leading-6 text-slate-500">
                Not sure which option to choose?
              </p>
              <p className="text-sm leading-6 text-slate-500">
                Send us a message and we&apos;ll be happy to point you in the
                right direction.
              </p>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
