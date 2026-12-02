import { Store } from "lucide-react";
import { LegalLinks } from "@/components/LegalLinks";
import { restaurantName } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Locale, PublicRestaurant } from "@/lib/types";

/**
 * What a guest sees when the restaurant is locked (Phase 15b: trial over and not paid).
 * Says nothing about billing: that is between the restaurant and Table & Bell.
 */
export function GuestLocked({ t, locale, restaurant }: { t: Dict; locale: Locale; restaurant: PublicRestaurant }) {
  return (
    <>
      <main id="main" className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-8 bg-cream">
        {restaurant.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={restaurant.logoUrl} alt="" className="w-16 h-16 rounded-2xl object-contain bg-white border border-line" />
        ) : (
          <span className="w-16 h-16 rounded-full bg-white border border-line flex items-center justify-center shadow-sm">
            <Store className="w-7 h-7 text-ember" aria-hidden />
          </span>
        )}
        <p className="text-sm font-semibold text-stone-500">{restaurantName(restaurant, locale)}</p>
        <h1 className="display text-2xl font-semibold max-w-sm">{t.lockedGuest}</h1>
      </main>
      <footer className="pb-6 text-center text-[11px] text-stone-500">
        <LegalLinks t={t} />
      </footer>
    </>
  );
}
