import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { HtmlLang } from "@/components/HtmlLang";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { hqCan, requireHq, type HqContext } from "@/lib/hq";

export const metadata: Metadata = { title: "HQ", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function navFor(hq: HqContext) {
  const items: { href: string; label: string }[] = [{ href: "/hq", label: "Overview" }];
  if (!hq.mfa) return items;
  if (hqCan(hq, "clients") || hqCan(hq, "subscriptions") || hqCan(hq, "account_help")) items.push({ href: "/hq/clients", label: "Clients" });
  if (hqCan(hq, "subscriptions")) items.push({ href: "/hq/billing", label: "Billing" });
  if (hqCan(hq, "invoices")) items.push({ href: "/hq/invoices", label: "Invoices" });
  if (hqCan(hq, "finance")) items.push({ href: "/hq/finance", label: "Finance" });
  if (hq.owner) items.push({ href: "/hq/team", label: "Team" }, { href: "/hq/audit", label: "Audit log" });
  items.push({ href: "/hq/security", label: "Security" });
  return items;
}

/** Table & Bell HQ: the company back office. English only, left to right. */
export default async function HqLayout({ children }: { children: React.ReactNode }) {
  const hq = await requireHq({ allowNoMfa: true });
  // Look for this browser (Phase 14a). HQ users are not staff rows, so it lives in a cookie.
  const look = (await cookies()).get("tb_hq_theme")?.value === "mono" ? "mono" : "warm";
  return (
    <div dir="ltr" lang="en" className="min-h-screen flex flex-col bg-cream">
      <HtmlLang locale="en" dir="ltr" />
      <header data-ui-theme={look} className="bg-ink text-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/hq" className="font-extrabold tracking-tight">
            Table &amp; Bell <span className="text-ember">HQ</span>
          </Link>
          <nav aria-label="HQ" className="flex flex-wrap gap-4 text-sm font-bold text-stone-300">
            {navFor(hq).map((i) => (
              <Link key={i.href} href={i.href} className="hover:text-white">
                {i.label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-3 text-xs text-stone-400">
            <span>
              {hq.name}
              {hq.owner && <span className="ms-1.5 px-1.5 py-0.5 rounded bg-ember text-white font-bold">Owner</span>}
            </span>
            <ThemeToggle mode="cookie" current={look} label={look === "mono" ? "Look: Mono. Switch to Warm" : "Look: Warm. Switch to Mono"} />
            <LogoutButton label="Log out" />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 text-sm">
        {children}
      </main>
    </div>
  );
}
