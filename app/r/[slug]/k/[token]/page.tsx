import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocaleRoot } from "@/components/LocaleRoot";
import { PickupStatus } from "@/components/guest/PickupStatus";
import { pickupSnapshot } from "@/lib/counter";
import { dict } from "@/lib/i18n";
import { guestLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Takeaway status from the slip QR. The token is the only key; the page shows no names or phone numbers. */
export default async function PickupPage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  const snap = await pickupSnapshot(token);
  if (!snap || snap.restaurant.slug !== slug) notFound();
  const locale = await guestLocale(snap.restaurant.country);
  return (
    <LocaleRoot locale={locale}>
      <PickupStatus t={dict(locale)} locale={locale} token={token} initial={snap} />
    </LocaleRoot>
  );
}
