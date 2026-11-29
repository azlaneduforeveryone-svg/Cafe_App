import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LogoutButton } from "@/components/LogoutButton";
import { getStaff } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** What staff of a suspended restaurant see instead of the app (Phase 10b). */
export default async function SuspendedPage() {
  const ctx = await getStaff();
  if (!ctx) redirect("/login");
  if (!ctx.restaurant.suspended) redirect("/dashboard");
  const locale = await hostLocale();
  const t = dict(locale);
  return (
    <AuthShell t={t} locale={locale} title={t.suspTitle} sub={ctx.restaurant.name}>
      <p className="text-sm leading-7 text-stone-700">{t.suspBody}</p>
      <p className="text-sm font-bold mt-3">{t.suspContact}</p>
      <div className="mt-6 flex justify-end">
        <LogoutButton label={t.logout} />
      </div>
    </AuthShell>
  );
}
