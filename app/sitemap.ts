import type { MetadataRoute } from "next";

const SITE = "https://tableandbell.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  // Each legal page in English, Arabic and Urdu, each listing the other two.
  const legal = (path: string): MetadataRoute.Sitemap => {
    const languages = { en: `${SITE}${path}`, ar: `${SITE}${path}?lang=ar`, ur: `${SITE}${path}?lang=ur` };
    return Object.values(languages).map((url) => ({
      url,
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.3,
      alternates: { languages },
    }));
  };
  return [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    ...legal("/privacy"),
    ...legal("/terms"),
  ];
}
