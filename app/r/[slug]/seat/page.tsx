import Link from "next/link";
import { notFound } from "next/navigation";
import { UserCheck } from "lucide-react";
import { LocaleRoot } from "@/components/LocaleRoot";
import { LegalLinks } from "@/components/LegalLinks";
import { dict } from "@/lib/i18n";
import { guestLocale } from "@/lib/locale";
import { restaurantName } from "@/lib/format";
import { getRestaurantBySlug, toPublic } from "@/lib/queue";
import { GuestLocked } from "@/components/guest/GuestLocked";

/** Shown after scanning a closed table in a staff-opened section (QA report SEC-08). */
export default async function SeatWaitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await getRestaurantBySlug(slug);
  if (!r) notFound();
  const locale = await guestLocale(r.country);
  const t = dict(locale);
  const p = toPublic(r);
  if (r.locked) {
    return (
      <LocaleRoot locale={locale}>
        <GuestLocked t={t} locale={locale} restaurant={p} />
      </LocaleRoot>
    );
  }
  return (
    <LocaleRoot locale={locale}>
      <main id="main" className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-8 bg-cream">
        {p.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.logoUrl} alt="" className="w-16 h-16 rounded-2xl object-contain bg-white border border-line" />
        ) : (
          <span className="w-16 h-16 rounded-full bg-white border border-line flex items-center justify-center shadow-sm">
            <UserCheck className="w-7 h-7 text-ember" aria-hidden />
          </span>
        )}
        <p className="text-sm font-bold text-stone-500">{restaurantName(p, locale)}</p>
        <h1 className="display text-2xl font-bold">{t.seatWaitTitle}</h1>
        <p className="text-sm text-stone-600 max-w-xs">{t.seatWaitBody}</p>
        <Link href={`/r/${slug}`} className="mt-2 px-4 py-2.5 rounded-xl bg-ink text-white text-sm font-bold">
          {t.seatWaitJoin}
        </Link>
      </main>
      <footer className="pb-6 text-center text-[11px] text-stone-500">
        <LegalLinks t={t} />
      </footer>
    </LocaleRoot>
  );
}
