import type { Metadata } from "next";
import { isDemoRestaurant } from "./demo";
import { restaurantName } from "./format";
import type { PublicRestaurant } from "./types";

/**
 * Customer restaurants are shown under their own name and logo only. Table & Bell's name and
 * logo appear on the demo restaurant (and on our own website), never on a customer's pages.
 */
export const showOurBrand = (r: { slug: string }) => isDemoRestaurant(r);

const NEUTRAL_ICON = "/guest-icon.png";
const NEUTRAL_APPLE = "/guest-apple-icon.png";

/** Browser tab title, tab icon and link preview for a restaurant's pages. */
export function restaurantMetadata(r: PublicRestaurant, description: string): Metadata {
  const name = restaurantName(r, "en");
  if (showOurBrand(r)) return { title: { absolute: `${name} | Table & Bell` }, robots: { index: false, follow: false } };
  return {
    title: { absolute: name },
    description,
    applicationName: name,
    robots: { index: false, follow: false },
    icons: { icon: r.logoUrl ?? NEUTRAL_ICON, apple: r.logoUrl ?? NEUTRAL_APPLE },
    openGraph: {
      type: "website",
      siteName: name,
      title: name,
      description,
      images: r.logoUrl ? [{ url: r.logoUrl, alt: name }] : [{ url: NEUTRAL_ICON, width: 512, height: 512, alt: name }],
    },
    twitter: { card: "summary", title: name, description, images: [r.logoUrl ?? NEUTRAL_ICON] },
  };
}
