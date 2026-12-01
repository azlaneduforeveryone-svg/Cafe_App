import { HostTopBar } from "@/components/HostTopBar";
import { LocaleRoot } from "@/components/LocaleRoot";
import { CounterView } from "@/components/host/CounterView";
import { requireStaff } from "@/lib/auth";
import { counterSnapshot } from "@/lib/counter";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { getMenu } from "@/lib/menu";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** Counter orders: takeaway, or for a walk-in guest at a table. */
export default async function CounterPage({ searchParams }: { searchParams: Promise<{ table?: string }> }) {
  const { staff, restaurant } = await requireStaff("orders.counter");
  const locale = await hostLocale();
  const t = dict(locale);
  const [initial, menu, sp] = await Promise.all([counterSnapshot(restaurant), getMenu(restaurant), searchParams]);
  return (
    <LocaleRoot locale={locale}>
      <HostTopBar t={t} locale={locale} restaurant={restaurant} active="counter" />
      <CounterView t={t} locale={locale} initial={initial} menu={menu} canPay={can(staff.role, "bills.pay")} startTable={typeof sp.table === "string" ? sp.table : null} />
    </LocaleRoot>
  );
}
