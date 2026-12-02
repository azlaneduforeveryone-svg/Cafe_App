"use client";

import { useState } from "react";
import { Percent, Plus, Trash2 } from "lucide-react";
import { billCharges, type BillTax, type BillTaxConfig } from "@/lib/billMath";
import { fmt } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";

const EXAMPLE = 1000;
const input = "rounded-xl border border-line bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ember";

/** Settings: whether menu prices include tax, the service charge, and up to 4 taxes with cash and card rates. */
export function BillTaxCard({ t, initial, currency, saudiNoVat = false }: { t: Dict; initial: BillTaxConfig; currency: string; saudiNoVat?: boolean }) {
  const [inclusive, setInclusive] = useState(initial.inclusive);
  const [service, setService] = useState(String(initial.servicePct));
  const [regNo, setRegNo] = useState(initial.taxRegNo ?? "");
  const [taxes, setTaxes] = useState<(BillTax & { k: number })[]>(initial.taxes.map((x, i) => ({ ...x, k: i })));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const cfg: BillTaxConfig = { inclusive, servicePct: Number(service) || 0, taxes: taxes.map((x) => ({ name: x.name || "Tax", cash: Number(x.cash) || 0, card: Number(x.card) || 0, onService: x.onService })) };
  const total = (m: string) => {
    const c = billCharges(cfg, EXAMPLE, m);
    return EXAMPLE + c.added;
  };
  const set = (k: number, patch: Partial<BillTax>) => setTaxes(taxes.map((x) => (x.k === k ? { ...x, ...patch } : x)));

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/host/bill-tax", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxRegNo: regNo.trim(), inclusive, servicePct: Number(service) || 0, taxes: taxes.map(({ name, cash, card, onService }) => ({ name: name.trim(), cash: Number(cash), card: Number(card), onService })) }),
    }).catch(() => null);
    setBusy(false);
    setMsg(res?.ok ? { ok: true, text: t.btSaved } : { ok: false, text: t.btErr });
  }

  return (
    <section className="p-5 rounded-2xl bg-white border border-line space-y-4">
      <div>
        <h2 className="font-semibold flex items-center gap-2">
          <Percent className="w-4 h-4 text-ember" aria-hidden />
          {t.btTitle}
        </h2>
        <p className="text-xs text-stone-600 mt-1">{t.btSub}</p>
      </div>

      {saudiNoVat && taxes.length > 0 && (
        <p role="alert" className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
          {t.btSaNoVat}
        </p>
      )}
      {saudiNoVat && taxes.length === 0 && <p className="text-[11px] text-stone-500">{t.btSaVatInfo}</p>}

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-stone-500">{t.btRegNo}</span>
        <input value={regNo} maxLength={40} dir="ltr" onChange={(e) => setRegNo(e.target.value)} placeholder="NTN / STRN / VAT" className={`${input} w-full max-w-xs`} />
        <span className="block text-[11px] text-stone-500">{t.btRegNoHelp}</span>
      </label>

      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-stone-500 mb-1">{t.btPrices}</legend>
        {[
          [false, t.btExclusive],
          [true, t.btInclusive],
        ].map(([v, label]) => (
          <label key={String(v)} className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" name="bt-inclusive" checked={inclusive === v} onChange={() => setInclusive(v as boolean)} className="accent-ember" />
            {label as string}
          </label>
        ))}
      </fieldset>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-stone-500">{t.btService}</span>
        <input type="number" min={0} max={30} step="0.01" inputMode="decimal" dir="ltr" value={service} onChange={(e) => setService(e.target.value)} className={`${input} w-28`} />
        <span className="block text-[11px] text-stone-500">{t.btServiceHelp}</span>
      </label>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500">{t.btTaxes}</p>
        {taxes.length === 0 && <p className="text-xs text-stone-500">{t.btNoTaxes}</p>}
        {taxes.map((x) => (
          <div key={x.k} className="p-3 rounded-xl bg-cream border border-line space-y-2">
            <div className="flex gap-2">
              <input value={x.name} maxLength={30} onChange={(e) => set(x.k, { name: e.target.value })} placeholder={t.btTaxName} aria-label={t.btTaxName} className={`${input} flex-1 min-w-0`} />
              <button type="button" onClick={() => setTaxes(taxes.filter((y) => y.k !== x.k))} aria-label={t.btRemove} className="px-2.5 rounded-xl border border-line bg-white text-stone-500 hover:text-red-600">
                <Trash2 className="w-4 h-4" aria-hidden />
              </button>
            </div>
            <div className="flex flex-wrap gap-3 items-end">
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-stone-600">{t.btCash}</span>
                <input type="number" min={0} max={50} step="0.01" inputMode="decimal" dir="ltr" value={x.cash} onChange={(e) => set(x.k, { cash: e.target.value as unknown as number })} className={`${input} w-24`} />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-stone-600">{t.btCard}</span>
                <input type="number" min={0} max={50} step="0.01" inputMode="decimal" dir="ltr" value={x.card} onChange={(e) => set(x.k, { card: e.target.value as unknown as number })} className={`${input} w-24`} />
              </label>
              <label className="flex items-center gap-2 text-xs pb-2.5">
                <input type="checkbox" checked={x.onService} onChange={(e) => set(x.k, { onService: e.target.checked })} className="accent-ember" />
                {t.btOnService}
              </label>
            </div>
          </div>
        ))}
        {taxes.length < 4 && (
          <button type="button" onClick={() => setTaxes([...taxes, { name: "", cash: 0, card: 0, onService: false, k: Date.now() }])} className="px-3 py-2 rounded-xl border border-line text-xs font-semibold flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" aria-hidden />
            {t.btAdd}
          </button>
        )}
      </div>

      <p className="text-xs text-stone-700 p-3 rounded-xl bg-stone-50 border border-line">
        <bdi>{fmt(t.btExample, { amount: money(EXAMPLE, currency) })}</bdi>: {t.btPayCash} <b className="ltr inline-block">{money(total("cash"), currency)}</b> · {t.btPayCard}{" "}
        <b className="ltr inline-block">{money(total("card"), currency)}</b>
      </p>

      <div className="flex items-center gap-3">
        <button type="button" disabled={busy} onClick={save} className="px-4 py-2.5 rounded-xl bg-ink text-white text-sm font-semibold disabled:opacity-60">
          {t.btSave}
        </button>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  );
}
