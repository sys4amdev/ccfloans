import type { Metadata } from "next";
import { localPath, site } from "@/lib/site";

export function pageMetadata(o: {
  title: string;
  description: string;
  path: string; // "" for the homepage
  absoluteTitle?: boolean; // skip the "| CCFLoans" suffix
  index?: boolean;
}): Metadata {
  const url = localPath(o.path); // resolved against metadataBase
  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: site.name,
      title: o.title,
      description: o.description,
      locale: "en_GB",
    },
    twitter: {
      card: "summary_large_image",
      title: o.title,
      description: o.description,
    },
    robots: o.index === false ? { index: false, follow: true } : undefined,
  };
}

/** Structured data for search engines. Empty details are left out, never faked. */
export function organizationJsonLd() {
  const { phone, email, address, social } = site;
  const hasAddress = Boolean(address.street || address.locality);
  return {
    "@context": "https://schema.org",
    "@type": "FinancialService",
    "@id": `${site.url}/#organization`,
    name: site.name,
    url: site.url,
    description: site.description,
    areaServed: { "@type": "Country", name: "Papua New Guinea" },
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(hasAddress
      ? {
          address: {
            "@type": "PostalAddress",
            ...(address.street ? { streetAddress: address.street } : {}),
            addressLocality: address.locality,
            addressRegion: address.region,
            addressCountry: "PG",
          },
        }
      : {}),
    ...(social.length > 0 ? { sameAs: social } : {}),
  };
}

export function contactPageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${site.name}`,
    url: `${site.url}${localPath("/contact")}`,
    mainEntity: { "@id": `${site.url}/#organization` },
  };
}
