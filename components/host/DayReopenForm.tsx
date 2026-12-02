"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import type { Dict } from "@/lib/i18n";

/** Reopen the day's close with a reason. The old close stays on record, marked reopened. */
export function DayReopenForm({ t, day, viaGrant }: { t: Dict; day: string; viaGrant: boolean }) {
  const router = useRouter();
  const d = t as unknown as Record<string, string>;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    if (busy || reason.trim().length < 3) return;
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/host/day-close/reopen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day, reason }) }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : { error: "network" };
    setBusy(false);
    if (!res?.ok) return setErr(d[`dcErr_${out.error}`] ?? t.errorGeneric);
    setOpen(false);
    router.refresh();
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-white text-sm font-semibold">
        <RotateCcw className="w-4 h-4" aria-hidden /> {t.dcReopen}
      </button>
    );
  return (
    <section className="no-print bg-white rounded-2xl border border-amber-300 p-4 space-y-2" aria-labelledby="dc-reopen">
      <h2 id="dc-reopen" className="font-semibold">
        {t.dcReopen}
      </h2>
      <p className="text-xs text-stone-600">{viaGrant ? t.dcReopenGrantNote : t.dcReopenNote}</p>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-stone-500">{t.dcReopenReason}</span>
        <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-line text-sm" />
      </label>
      {err && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {err}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy || reason.trim().length < 3} onClick={submit} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold disabled:opacity-50">
          {t.dcReopenNow}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-600">
          {t.cancel}
        </button>
      </div>
    </section>
  );
}
