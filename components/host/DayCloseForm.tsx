"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";
import type { Country } from "@/lib/types";

/** Notes and coins in common use, for the count helper. */
const DENOMS: Record<Country, number[]> = {
  PK: [5000, 1000, 500, 100, 75, 50, 20, 10, 5, 2, 1],
  SA: [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25],
};

const input = "w-full px-3 py-2 rounded-xl border border-line text-sm bg-white focus:outline-none focus:ring-2 focus:ring-ember";

export function DayCloseForm({ t, day, country, currency, cashSales }: { t: Dict; day: string; country: Country; currency: string; cashSales: number }) {
  const router = useRouter();
  const [float, setFloat] = useState("");
  const [paidOut, setPaidOut] = useState("");
  const [paidOutNote, setPaidOutNote] = useState("");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [showCount, setShowCount] = useState(false);
  const [qty, setQty] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const d = t as unknown as Record<string, string>;

  const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const valid = [float, paidOut, counted].every((s) => s.trim() === "" || (Number.isFinite(Number(s)) && Number(s) >= 0)) && counted.trim() !== "";
  // Preview only: the server works out the real figure from the bills at the moment of closing.
  const expected = Math.round((num(float) + cashSales - num(paidOut)) * 100) / 100;
  const diff = Math.round((num(counted) - expected) * 100) / 100;

  function applyCount(next: Record<number, string>) {
    setQty(next);
    const total = DENOMS[country].reduce((s, v) => s + v * (Number(next[v]) || 0), 0);
    setCounted(String(Math.round(total * 100) / 100));
  }

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/host/day-close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, openingFloat: num(float), paidOut: num(paidOut), paidOutNote, counted: num(counted), note }),
    }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : { error: "network" };
    setBusy(false);
    setConfirm(false);
    if (!res?.ok) return setErr(d[`dcErr_${out.error}`] ?? t.errorGeneric);
    router.refresh();
  }

  return (
    <section className="bg-white rounded-2xl border border-line p-4 space-y-3" aria-labelledby="dc-form">
      <h2 id="dc-form" className="font-semibold">
        {t.dcCountTitle}
      </h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="block text-xs font-semibold text-stone-500">{t.dcFloat}</span>
          <input className={`${input} ltr`} inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} placeholder="0" />
          <span className="block text-[11px] text-stone-500">{t.dcFloatHelp}</span>
        </label>
        <label className="space-y-1">
          <span className="block text-xs font-semibold text-stone-500">{t.dcPaidOut}</span>
          <input className={`${input} ltr`} inputMode="decimal" value={paidOut} onChange={(e) => setPaidOut(e.target.value)} placeholder="0" />
          <input className={input} value={paidOutNote} maxLength={200} onChange={(e) => setPaidOutNote(e.target.value)} placeholder={t.dcPaidOutNote} aria-label={t.dcPaidOutNote} />
        </label>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="dc-counted" className="text-xs font-semibold text-stone-500">
            {t.dcCounted}
          </label>
          <button type="button" onClick={() => setShowCount(!showCount)} className="text-xs font-semibold text-ember flex items-center gap-1">
            <Calculator className="w-3.5 h-3.5" aria-hidden /> {t.dcCountHelper}
          </button>
        </div>
        <input id="dc-counted" className={`${input} ltr text-lg font-semibold`} inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="0" />
        {showCount && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            {DENOMS[country].map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <span className="w-14 text-end font-semibold ltr">{v}</span>
                <span aria-hidden>×</span>
                <input
                  className="w-16 px-2 py-1 rounded-lg border border-line text-sm ltr"
                  inputMode="numeric"
                  value={qty[v] ?? ""}
                  onChange={(e) => applyCount({ ...qty, [v]: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                  aria-label={`${v} × `}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      <label className="block space-y-1">
        <span className="block text-xs font-semibold text-stone-500">{t.dcNote}</span>
        <input className={input} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </label>

      {counted.trim() !== "" && (
        <p className={`text-sm font-semibold ${diff === 0 ? "text-emerald-700" : diff > 0 ? "text-amber-700" : "text-red-700"}`}>
          {t.dcExpected} <span className="ltr">{money(expected, currency)}</span> ·{" "}
          {diff === 0 ? t.dcBalanced : fmt(diff > 0 ? t.dcOver : t.dcShort, { amount: money(Math.abs(diff), currency) })}
        </p>
      )}
      {err && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {err}
        </p>
      )}
      {confirm ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{t.dcConfirm}</p>
          <button type="button" onClick={submit} disabled={busy} className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-60">
            {t.dcCloseNow}
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-600">
            {t.cancel}
          </button>
        </div>
      ) : (
        <button type="button" disabled={!valid} onClick={() => setConfirm(true)} className="px-4 py-2.5 rounded-xl bg-ink text-white text-sm font-semibold disabled:opacity-50">
          {t.dcClose}
        </button>
      )}
    </section>
  );
}
