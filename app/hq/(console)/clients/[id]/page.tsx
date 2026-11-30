import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountHelp, SubscriptionControls } from "@/components/hq/ClientControls";
import { hqCan, requireHq } from "@/lib/hq";
import { clientDetail } from "@/lib/hqClients";
import { money } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const dt = (ms: number | null, time = false) =>
  ms
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "Asia/Riyadh" }).format(ms)
    : "–";

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="p-4 rounded-2xl bg-white border border-line space-y-3">
      <h2 className="font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** HQ: one restaurant. What each section shows depends on the employee's ticked boxes. */
export default async function HqClientPage({ params }: { params: Promise<{ id: string }> }) {
  const hq = await requireHq();
  const canSubs = hqCan(hq, "subscriptions");
  const canHelp = hqCan(hq, "account_help");
  const canInv = hqCan(hq, "invoices") || canSubs;
  if (!hqCan(hq, "clients") && !canSubs && !canHelp && !canInv) notFound();
  const { id } = await params;
  const c = await clientDetail(id);
  if (!c) notFound();

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <Link href="/hq/clients" className="text-xs font-bold text-ember hover:underline">
          All clients
        </Link>
        <h1 className="text-2xl font-extrabold mt-1">
          {c.name}
          {c.demo && <span className="ms-2 align-middle px-2 py-0.5 rounded-full bg-stone-200 text-[10px] font-extrabold">DEMO</span>}
        </h1>
        <p className="text-stone-500">
          {c.slug} · {c.country === "SA" ? "Saudi Arabia" : "Pakistan"}
          {c.city ? ` · ${c.city}` : ""} · joined {dt(c.createdAt)}
        </p>
      </div>

      {c.suspendedAt && (
        <p role="status" className="p-3 rounded-xl bg-red-50 border border-red-200 font-semibold text-red-800">
          Suspended since {dt(c.suspendedAt, true)}. Reason: {c.suspendedReason || "–"}
        </p>
      )}

      <Box title="Plan">
        <dl className="grid sm:grid-cols-4 gap-3">
          {[
            ["Paid Pro until", dt(c.proUntil)],
            ["Trial until", dt(c.trialEndsAt)],
            ["Free Pro by HQ", c.plan === "pro" ? "Yes" : "No"],
            ["Card subscription", c.subscription ? `${c.subscription.status} (${c.subscription.provider})` : "None"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-bold text-stone-500">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {canSubs && <SubscriptionControls id={c.id} comp={c.plan === "pro"} suspended={!!c.suspendedAt} demo={c.demo} />}
      </Box>

      <Box title="Staff logins">
        {c.staff.length === 0 ? (
          <p className="text-stone-500">No staff yet (owner link not used).</p>
        ) : (
          <ul className="divide-y divide-line">
            {c.staff.map((s) => (
              <li key={s.userId} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    {s.name} <span className="font-normal text-stone-500 capitalize">{s.role}</span>
                  </p>
                  <p className="text-xs text-stone-600">
                    {s.login} · 2FA {s.mfa ? "on" : "off"} · last login {dt(s.lastSignIn, true)}
                  </p>
                </div>
                {canHelp && !c.demo && <AccountHelp id={c.id} userId={s.userId} name={s.name} phone={s.loginType === "phone"} mfa={s.mfa} />}
              </li>
            ))}
          </ul>
        )}
      </Box>

      {canInv && (
        <Box title="Invoices">
          {c.invoices.length === 0 ? (
            <p className="text-stone-500">No invoices yet.</p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {c.invoices.map((i) => (
                  <tr key={i.id} className="border-t border-line first:border-0">
                    <td className="py-1.5 pe-3">
                      <Link href={`/hq/invoices/${i.id}`} className="font-bold text-ember hover:underline">
                        {i.number}
                      </Link>
                    </td>
                    <td className="py-1.5 pe-3">{dt(i.issuedAt)}</td>
                    <td className="py-1.5 pe-3">{money(i.total, i.currency)}</td>
                    <td className="py-1.5 pe-3">{i.method.replaceAll("_", " ")}</td>
                    <td className="py-1.5">{i.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Box>
      )}
    </div>
  );
}
