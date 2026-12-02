import Link from "next/link";
import { BarChart3, BookOpen, Brain, ChefHat, Crown, Gift, UserCog, LayoutGrid, LayoutList, Receipt, Settings, ShoppingBag, Utensils, Wallet, Zap } from "lucide-react";
import { Brand } from "./Brand";
import { LangSwitch } from "./LangSwitch";
import { LogoutButton } from "./LogoutButton";
import { ThemeToggle } from "./ThemeToggle";
import { HOST_COOKIE } from "@/lib/locale";
import { FREE_LIMIT, alertsUsedNow, toPublic } from "@/lib/queue";
import { fmt, restaurantName } from "@/lib/format";
import { showOurBrand } from "@/lib/whiteLabel";
import { getStaff } from "@/lib/auth";
import { can, type Permission } from "@/lib/permissions";
import type { Dict } from "@/lib/i18n";
import type { Locale, Restaurant } from "@/lib/types";

export async function HostTopBar({
  t,
  locale,
  restaurant,
  active,
}: {
  t: Dict;
  locale: Locale;
  restaurant: Restaurant;
  active: "queue" | "floor" | "counter" | "receipts" | "close" | "kitchen" | "menu" | "loyalty" | "trivia" | "reports" | "staff" | "settings" | "plans";
}) {
  const alertsUsed = alertsUsedNow(restaurant);
  const me = (await getStaff())?.staff;
  const role = me?.role;
  const look = me?.uiTheme === "mono" ? "mono" : "warm";
  const may = (p: Permission) => can(role, p);
  const all = [
    { key: "queue", href: "/dashboard", label: t.dashboard, Icon: LayoutList, perm: "queue.view" },
    { key: "floor", href: "/dashboard/floor", label: t.floorNav, Icon: LayoutGrid, perm: "floor.view" },
    { key: "counter", href: "/dashboard/counter", label: t.counterNav, Icon: ShoppingBag, perm: "orders.counter" },
    { key: "receipts", href: "/dashboard/receipts", label: t.rcNav, Icon: Receipt, perm: "bills.pay" },
    { key: "close", href: "/dashboard/close", label: t.dcNav, Icon: Wallet, perm: "cash.close" },
    { key: "kitchen", href: "/dashboard/kitchen", label: t.kitchenNav, Icon: ChefHat, perm: "kitchen.view" },
    { key: "menu", href: "/dashboard/menu", label: t.menuNav, Icon: BookOpen, perm: "menu.edit" },
    { key: "loyalty", href: "/dashboard/loyalty", label: t.loyaltyNav, Icon: Gift, perm: "loyalty.manage" },
    { key: "trivia", href: "/dashboard/trivia", label: t.triviaNav, Icon: Brain, perm: "trivia.manage" },
    { key: "reports", href: "/dashboard/reports", label: t.reportsNav, Icon: BarChart3, perm: "reports.view" },
    { key: "staff", href: "/dashboard/staff", label: t.staffNav, Icon: UserCog, perm: "staff.manage" },
    { key: "settings", href: "/dashboard/settings", label: t.settings, Icon: Settings, perm: "settings.manage" },
    { key: "plans", href: "/dashboard/billing", label: t.plans, Icon: Crown, perm: "billing.manage" },
  ] as const;
  const nav = all.filter((n) => may(n.perm));
  const atLimit = restaurant.plan === "free" && alertsUsed >= FREE_LIMIT;
  // On a free trial (not paid, not set to Pro by hand): show the days left, not "unlimited".
  const trialEnds = trialEnd(restaurant, locale);
  const logoUrl = toPublic(restaurant).logoUrl;

  return (
    <header data-ui-theme={look} className="no-print sticky top-0 z-40 bg-ink text-cream border-b border-ink-2 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {showOurBrand(restaurant) ? (
            <>
              <Brand name={t.brand} href="/dashboard" />
              <span className="hidden md:inline text-xs text-stone-400 truncate max-w-48">{restaurantName(restaurant, locale)}</span>
            </>
          ) : (
            // Customers see their own restaurant here, not Table & Bell.
            <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="" className="w-9 h-9 rounded-xl object-contain bg-white shrink-0" />
              ) : (
                <span className="w-9 h-9 rounded-full bg-ember text-white flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" aria-hidden />
                </span>
              )}
              <span className="font-extrabold text-sm sm:text-base truncate max-w-40 sm:max-w-56">{restaurantName(restaurant, locale)}</span>
            </Link>
          )}
        </div>

        <nav className="flex items-center bg-ink-2 p-1 rounded-xl border border-stone-700/70 max-w-full overflow-x-auto">
          {nav.map(({ key, href, label, Icon }) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              aria-label={label}
              title={label}
              className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ember ${
                active === key ? "bg-ember text-white shadow" : "text-stone-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden />
              {/* Thirteen pages do not fit with every label, and the bar used to clip the ones on the right.
                  The bar is capped at 1280px wide, so this holds on every screen: the current page is named, the rest are icons with their name on hover. */}
              <span className={active === key ? "hidden sm:inline" : "sr-only"}>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {may("billing.manage") && (
          <Link
            href="/dashboard/billing"
            className={`hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
              restaurant.plan === "pro"
                ? "bg-emerald-950/80 border-emerald-500/40 text-emerald-300"
                : atLimit
                  ? "bg-red-950 border-red-500 text-red-200"
                  : "bg-amber-950/60 border-gold/40 text-gold"
            }`}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden />
            {restaurant.plan === "pro" ? (
              trialEnds ? (
                // The end date, not a day count, so it can never be off by one (QA report NEW-04).
                trialEnds.lastDay ? t.proTrialOneDay : fmt(t.proTrialEnds, { d: trialEnds.label })
              ) : (
                t.proUnlimited
              )
            ) : (
              <span>
                <span className="ltr">
                  {alertsUsed}/{FREE_LIMIT}
                </span>{" "}
                {t.alertsUsed}
              </span>
            )}
          </Link>
          )}
          <LangSwitch current={locale} cookie={HOST_COOKIE} />
          {me && <ThemeToggle current={look} label={look === "mono" ? t.themeToWarm : t.themeToMono} />}
          <LogoutButton label={t.logout} />
        </div>
      </div>
    </header>
  );
}

/** When a free Pro trial ends ("11 Dec" in the restaurant's time zone), or null if not on one. */
function trialEnd(r: Restaurant, locale: Locale): { label: string; lastDay: boolean } | null {
  const now = Date.now();
  if (r.basePlan === "pro" || (r.proUntil && r.proUntil > now) || !r.trialEndsAt || r.trialEndsAt <= now) return null;
  const timeZone = r.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi";
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone });
  const tag = locale === "ar" ? "ar-SA-u-nu-latn" : locale === "ur" ? "ur-PK" : "en-GB";
  return {
    label: new Date(r.trialEndsAt).toLocaleDateString(tag, { day: "numeric", month: "short", timeZone }),
    lastDay: day(r.trialEndsAt) === day(now),
  };
}
