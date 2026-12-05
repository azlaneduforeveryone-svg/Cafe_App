import type { MetadataRoute } from "next";

const SITE = "https://tableandbell.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  // Each public page in English, Arabic and Urdu, each listing the other two.
  const inAll = (path: string, changeFrequency: "weekly" | "monthly" | "yearly", priority: number): MetadataRoute.Sitemap => {
    const sep = path.includes("?") ? "&" : "?";
    const languages = { en: `${SITE}${path}`, ar: `${SITE}${path}${sep}lang=ar`, ur: `${SITE}${path}${sep}lang=ur` };
    return Object.values(languages).map((url) => ({ url, lastModified: now, changeFrequency, priority, alternates: { languages } }));
  };
  return [
    ...inAll("/", "weekly", 1),
    ...inAll("/pricing", "monthly", 0.8),
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    ...inAll("/privacy", "yearly", 0.3),
    ...inAll("/terms", "yearly", 0.3),
  ];
}
