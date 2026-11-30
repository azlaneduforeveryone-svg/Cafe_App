import Link from "next/link";
import { adminClient } from "@/lib/supabase/admin";
import { HQ_PERMS, HQ_PERM_INFO, hqCan, requireHq } from "@/lib/hq";

export const dynamic = "force-dynamic";

const HREF: Partial<Record<(typeof HQ_PERMS)[number], string>> = { clients: "/hq/clients", subscriptions: "/hq/clients", account_help: "/hq/clients", invoices: "/hq/invoices", finance: "/hq/finance" };

async function counts() {
  const db = adminClient();
  const now = new Date().toISOString();
  const [all, pro, trial] = await Promise.all([
    db.from("restaurants").select("id", { count: "exact", head: true }),
    db.from("restaurants").select("id", { count: "exact", head: true }).gt("pro_until", now),
    db.from("restaurants").select("id", { count: "exact", head: true }).gt("trial_ends_at", now),
  ]);
  return { all: all.count ?? 0, pro: pro.count ?? 0, trial: trial.count ?? 0 };
}

export default async function HqHome() {
  const hq = await requireHq({ allowNoMfa: true });
  if (!hq.mfa) {
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-2xl font-extrabold">Welcome, {hq.name}</h1>
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
          <p className="font-bold">Turn on two-factor login to use HQ.</p>
          <p>HQ can change clients&apos; subscriptions and accounts, so every HQ login must use an authenticator app.</p>
          <Link href="/hq/security" className="inline-block mt-1 px-4 py-2 rounded-xl bg-ink text-white font-bold">
            Set up two-factor login
          </Link>
        </div>
      </div>
    );
  }
  const c = hqCan(hq, "clients") || hqCan(hq, "subscriptions") ? await counts() : null;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Welcome, {hq.name}</h1>
      {c && (
        <div className="grid grid-cols-3 gap-3 max-w-xl">
          {[
            ["Restaurants", c.all],
            ["On Pro (paid)", c.pro],
            ["In trial", c.trial],
          ].map(([k, v]) => (
            <div key={k} className="p-4 rounded-2xl bg-white border border-line">
              <p className="text-xs text-stone-500 font-bold">{k}</p>
              <p className="text-2xl font-extrabold mt-1">{v}</p>
            </div>
          ))}
        </div>
      )}
      <section className="space-y-2">
        <h2 className="font-extrabold">Your access</h2>
        <ul className="grid sm:grid-cols-2 gap-2 max-w-3xl">
          {HQ_PERMS.map((p) => {
            const on = hqCan(hq, p);
            const href = HREF[p];
            return (
              <li key={p} className={`p-3 rounded-xl border ${on ? "bg-white border-line" : "bg-stone-50 border-stone-200 text-stone-400"}`}>
                <p className="font-bold">
                  {on && href ? (
                    <Link href={href} className="text-ember hover:underline">
                      {HQ_PERM_INFO[p].label}
                    </Link>
                  ) : (
                    HQ_PERM_INFO[p].label
                  )}
                  {!on && " (no access)"}
                  {on && !href && " (coming soon)"}
                </p>
                <p className="text-xs mt-0.5">{HQ_PERM_INFO[p].help}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
