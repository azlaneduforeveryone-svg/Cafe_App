import type { Metadata } from "next";
import { getRestaurantBySlug, toPublic } from "@/lib/queue";
import { restaurantMetadata } from "@/lib/whiteLabel";

/** Guest pages carry the restaurant's own name and logo in the browser tab and link previews. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await getRestaurantBySlug(slug);
  if (!r) return { robots: { index: false, follow: false } };
  const p = toPublic(r);
  return restaurantMetadata(p, `Join the waiting list at ${p.name}. No app needed.`);
}

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
