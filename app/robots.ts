import type { MetadataRoute } from "next";

const SITE = "https://tableandbell.com";

/** Marketing pages may be indexed; restaurant, guest and staff pages may not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private pages are kept out of search by the X-Robots-Tag: noindex header (next.config.ts),
      // so they are not listed here: robots.txt is public and would only map them for attackers (QA 5 Dec: S4).
      disallow: ["/api/"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
