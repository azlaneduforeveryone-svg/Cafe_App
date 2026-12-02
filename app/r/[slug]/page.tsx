import { notFound } from "next/navigation";
import { LocaleRoot } from "@/components/LocaleRoot";
import { GuestFrame } from "@/components/guest/GuestFrame";
import { DemoLinks } from "@/components/guest/DemoLinks";
import { JoinForm } from "@/components/guest/JoinForm";
import { GuestLocked } from "@/components/guest/GuestLocked";
import { RestaurantContact } from "@/components/guest/RestaurantContact";
import { demoLinks } from "@/lib/demoLinks";
import { dict } from "@/lib/i18n";
import { guestLocale } from "@/lib/locale";
import { getRestaurantBySlug, joinInfo, toPublic } from "@/lib/queue";

export default async function JoinPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await getRestaurantBySlug(slug);
  if (!r) notFound();
  const locale = await guestLocale(r.country);
  const t = dict(locale);
  const restaurant = toPublic(r);
  if (r.locked) {
    return (
      <LocaleRoot locale={locale}>
        <GuestLocked t={t} locale={locale} restaurant={restaurant} />
      </LocaleRoot>
    );
  }
  const [{ eta, waiting }, demo] = await Promise.all([joinInfo(r), demoLinks(r)]);

  return (
    <LocaleRoot locale={locale}>
      <GuestFrame t={t} locale={locale} restaurant={restaurant} nowServing={r.nowServing}>
        {demo && <DemoLinks t={t} table={demo.table} />}
        <JoinForm t={t} locale={locale} restaurant={restaurant} eta={eta} waiting={waiting} />
        <RestaurantContact t={t} contact={r.contact} />
      </GuestFrame>
    </LocaleRoot>
  );
}
