import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number }[] = [
    { path: "", priority: 1 },
    { path: "/new-client", priority: 0.9 },
    { path: "/existing-client", priority: 0.7 },
    { path: "/contact", priority: 0.6 },
    { path: "/privacy-policy", priority: 0.3 },
  ];
  return pages.map((p) => ({ url: absoluteUrl(p.path), priority: p.priority }));
}
