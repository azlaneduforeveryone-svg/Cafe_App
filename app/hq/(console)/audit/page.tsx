import Link from "next/link";
import { requireHq } from "@/lib/hq";
import { adminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const PAGE = 100;
const dt = (s: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Riyadh" }).format(new Date(s));

/** HQ audit log (owner only): every HQ action, newest first. Times in Riyadh time. */
export default async function HqAuditPage({ searchParams }: { searchParams: Promise<{ who?: string; before?: string }> }) {
  await requireHq({ ownerOnly: true });
  const { who, before } = await searchParams;
  let q = adminClient().from("hq_audit").select("id, at, actor_email, action, target_type, target_id, target_label, details").order("id", { ascending: false }).limit(PAGE);
  if (who) q = q.eq("actor_email", who.toLowerCase());
  if (before && /^\d+$/.test(before)) q = q.lt("id", Number(before));
  const { data } = await q;
  const rows = data ?? [];
  const last = rows.at(-1)?.id as number | undefined;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">Audit log</h1>
          <p className="text-stone-600 mt-1">Every HQ action. Entries can&apos;t be changed or deleted. Times are Riyadh time.</p>
        </div>
        <form className="flex gap-2">
          <input name="who" defaultValue={who ?? ""} placeholder="Filter by email" aria-label="Filter by email" className="px-3 py-2 rounded-xl bg-white border border-line" />
          <button className="px-3 py-2 rounded-xl bg-ink text-white text-xs font-bold">Filter</button>
          {who && (
            <Link href="/hq/audit" className="px-3 py-2 text-xs font-bold text-ember">
              Clear
            </Link>
          )}
        </form>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-xs">
          <thead className="text-start text-stone-500 bg-cream">
            <tr>
              {["When", "Who", "Action", "Target", "Details"].map((h) => (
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
                  Nothing yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id as number} className="border-t border-line align-top">
                <td className="px-3 py-2 whitespace-nowrap">{dt(r.at as string)}</td>
                <td className="px-3 py-2">{r.actor_email as string}</td>
                <td className="px-3 py-2 font-bold">{(r.action as string).replaceAll("_", " ")}</td>
                <td className="px-3 py-2">
                  {(r.target_label as string) || (r.target_id as string) || "–"}
                  {r.target_type ? <span className="block text-stone-400">{r.target_type as string}</span> : null}
                </td>
                <td className="px-3 py-2 font-mono text-[11px] text-stone-600 max-w-md break-all">
                  {Object.keys((r.details as object) ?? {}).length ? JSON.stringify(r.details) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === PAGE && last && (
        <Link href={`/hq/audit?${new URLSearchParams({ ...(who ? { who } : {}), before: String(last) })}`} className="inline-block font-bold text-ember">
          Older entries
        </Link>
      )}
    </div>
  );
}
