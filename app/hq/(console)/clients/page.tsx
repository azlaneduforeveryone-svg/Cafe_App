import Link from "next/link";
import { notFound } from "next/navigation";
import { hqCan, requireHq } from "@/lib/hq";
import { searchClients, type ClientStatus } from "@/lib/hqClients";

export const dynamic = "force-dynamic";

const STATUS: Record<ClientStatus, { label: string; cls: string }> = {
  paid: { label: "Pro (paid)", cls: "bg-emerald-100 text-emerald-800" },
  comp: { label: "Pro (free, by HQ)", cls: "bg-sky-100 text-sky-800" },
  trial: { label: "Trial", cls: "bg-amber-100 text-amber-800" },
  free: { label: "Free", cls: "bg-stone-100 text-stone-600" },
  suspended: { label: "Suspended", cls: "bg-red-100 text-red-800" },
};
const day = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Riyadh" }).format(ms);

/** HQ: every restaurant, searchable. Open one to manage it. */
export default async function HqClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const hq = await requireHq();
  if (!hqCan(hq, "clients") && !hqCan(hq, "subscriptions") && !hqCan(hq, "account_help")) notFound();
  const { q = "", status = "" } = await searchParams;
  const rows = await searchClients(q, status in STATUS ? status : "");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Clients</h1>
        {hqCan(hq, "clients") && (
          <Link href="/hq/clients/new" className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">
            Set up a new client
          </Link>
        )}
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Name, address slug or city" aria-label="Search" className="px-3 py-2 rounded-xl bg-white border border-line min-w-64" />
        <select name="status" defaultValue={status} aria-label="Status" className="px-3 py-2 rounded-xl bg-white border border-line">
          <option value="">All statuses</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <button className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">Search</button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-xs">
          <thead className="bg-cream text-stone-500">
            <tr>
              {["Restaurant", "Country", "Status", "Until", "Joined"].map((h) => (
                <th key={h} className="text-start px-3 py-2 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-stone-500">
                  No restaurants found.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-3 py-2">
                  <Link href={`/hq/clients/${r.id}`} className="font-bold text-ember hover:underline">
                    {r.name}
                  </Link>
                  <span className="block text-stone-400">
                    {r.slug}
                    {r.city ? `, ${r.city}` : ""}
                  </span>
                </td>
                <td className="px-3 py-2">{r.country === "SA" ? "Saudi Arabia" : "Pakistan"}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded-full font-bold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                </td>
                <td className="px-3 py-2">{r.until ? day(r.until) : "–"}</td>
                <td className="px-3 py-2">{day(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 200 && <p className="text-stone-500">Showing the newest 200. Search to narrow down.</p>}
    </div>
  );
}
