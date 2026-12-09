const raw = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const site = {
  name: "CCFLoans",
  legalName: "Capital Crest Finance",

  // Public website URL
  url: raw.replace(/\/+$/, ""),

  description:
    "Apply online for a loan from CCFLoans in Papua New Guinea. Complete a short form and our team will review your application and contact you.",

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
