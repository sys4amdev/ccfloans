const raw = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const site = {
  name: "CCFLoans",
  legalName: "Capital Crest Finance",
  // The registered legal entity behind the CCFLoans trading name.
  // Use the EXACT registered name (including "Limited" or "Ltd" if it is part of it).
  tradingName: "CCFLoans",
  registrationNumber: "", // optional: company registration number, shown in the footer if filled in

  // Public website URL
  url: raw.replace(/\/+$/, ""),

  description:
    "Apply for a personal loan online in Papua New Guinea with CCFLoans (Capital Crest Finance). Submit your application quickly and securely.",

  locale: "en_PG",
  country: "PG",
  currency: "PGK",

  phone: "",
  email: "",

  address: {
    street: "",
    locality: "Port Moresby",
    region: "National Capital District",
    country: "Papua New Guinea",
  },

  social: [] as string[],
};

// Public website paths only
export const localPath = (path: string) =>
  path.startsWith("/") ? path : `/${path}`;

export const absoluteUrl = (path: string) => `${site.url}${localPath(path)}`;

/** Only the real production site should be indexed. */
export const isProduction = process.env.VERCEL_ENV
  ? process.env.VERCEL_ENV === "production"
  : process.env.NODE_ENV === "production";
