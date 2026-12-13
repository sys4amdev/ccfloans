import type { Metadata } from "next";
import { localPath, site, isProduction } from "@/lib/site";

export function pageMetadata(o: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  index?: boolean;
}): Metadata {
  const url = localPath(o.path);

  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,

    description: o.description,

    alternates: {
      canonical: url,
    },

    openGraph: {
      type: "website",
      url,
      siteName: site.name,
      title: o.title,
      description: o.description,
      locale: site.locale.replace("_", "-"),
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: o.description,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: o.title,
      description: o.description,
      images: ["/opengraph-image.png"],
    },

    robots: {
      index: o.index !== false && isProduction,
      follow: true,
    },
  };
}

/**
 * Organization structured data.
 * Only verified public business information is included.
 */
export function organizationJsonLd() {
  const { phone, email, address, social } = site;

  const hasAddress = Boolean(address.street || address.locality);

  return {
    "@context": "https://schema.org",
    "@type": "FinancialService",
    "@id": `${site.url}/#organization`,

    name: site.name,
    legalName: site.legalName,
    url: site.url,
    description: site.description,

    areaServed: {
      "@type": "Country",
      name: "Papua New Guinea",
    },

    currenciesAccepted: site.currency,

    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),

    ...(hasAddress
      ? {
          address: {
            "@type": "PostalAddress",
            ...(address.street ? { streetAddress: address.street } : {}),
            ...(address.locality ? { addressLocality: address.locality } : {}),
            ...(address.region ? { addressRegion: address.region } : {}),
            addressCountry: site.country,
          },
        }
      : {}),

    ...(social.length > 0 ? { sameAs: social } : {}),
  };
}

/**
 * Public contact page structured data.
 */
export function contactPageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${site.name}`,
    url: `${site.url}${localPath("/contact-us")}`,
    mainEntity: {
      "@id": `${site.url}/#organization`,
    },
  };
}
