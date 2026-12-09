const raw = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const site = {
  name: "CCFLoans",
  url: raw.replace(/\/+$/, ""),
  description:
    "Apply online for a loan from CCFLoans in Papua New Guinea. Complete a short form and our team will review your application and contact you.",
  // Fill in REAL public business details. Anything left empty is left out of the page data.
  phone: "",
  email: "",
  address: {
    street: "",
    locality: "Port Moresby",
    region: "National Capital District",
  },
  social: [] as string[], // e.g. your Facebook page URL
};

// Change this one value if the language prefix ever changes
export const LOCALE_PREFIX = "/en";
export const localPath = (path: string) => `${LOCALE_PREFIX}${path}`;
export const absoluteUrl = (path: string) => `${site.url}${localPath(path)}`;

/** Only the real production site should be indexed, never previews or local builds. */
export const isProduction = process.env.VERCEL_ENV
  ? process.env.VERCEL_ENV === "production"
  : process.env.NODE_ENV === "production";
