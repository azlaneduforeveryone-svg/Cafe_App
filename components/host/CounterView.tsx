"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChefHat, Minus, Plus, Printer, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { MarkPaidModal, type PaidExtras } from "./MarkPaid";
import { useLive, useNow } from "@/components/useLive";
import { playChime, unlockAudio } from "@/lib/chime";
import { fmt, tr } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";
import type { CounterSnapshot, TakeawayCard } from "@/lib/counter";
import type { Locale, Menu, MenuItem, PayMethod, SpiceLevel } from "@/lib/types";

interface CartLine {
  key: string;
  id: string;
  portion: string | null;
  spice: SpiceLevel | null;
  qty: number;
}

const input = "w-full px-3 py-2 rounded-xl border border-line text-sm bg-white focus:outline-none focus:ring-2 focus:ring-ember";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const out = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : { error: "network" };
  return { ok: !!res?.ok, out };
}

export function CounterView({
  t,
  locale,
  initial,
  menu,
  canPay,
  startTable,
}: {
  t: Dict;
  locale: Locale;
  initial: CounterSnapshot;
  menu: Menu;
  canPay: boolean;
  startTable: string | null;
}) {
  const { data, gone, clockOffset, refresh } = useLive("/api/host/counter", initial);
  const now = useNow(clockOffset);
  const router = useRouter();
  const d = t as unknown as Record<string, string>;
  const cur = data.currency;

  const [mode, setMode] = useState<"takeaway" | "table">(startTable && initial.tables.some((x) => x.id === startTable) ? "table" : "takeaway");
  const [tableId, setTableId] = useState<string>(startTable ?? "");
  const [addingTo, setAddingTo] = useState<TakeawayCard | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [cat, setCat] = useState<string>("");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [paying, setPaying] = useState<TakeawayCard | null>(null);
  const [cancelling, setCancelling] = useState<TakeawayCard | null>(null);
  const [created, setCreated] = useState<{ id: string; number: number } | null>(null);

  useEffect(() => {
    if (gone) router.replace("/login");
  }, [gone, router]);

  // Chime when a takeaway becomes ready.
  const readyCount = data.takeaways.filter((x) => x.stage === "ready").length;
  const seen = useRef(readyCount);
  useEffect(() => {
    if (readyCount > seen.current) playChime();
    seen.current = readyCount;
  }, [readyCount]);

  const show = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };
  const errText = (code?: unknown) => (typeof code === "string" && d[`counterErr_${code}`]) || t.errorGeneric;

  const itemById = useMemo(() => new Map(menu.items.map((i) => [i.id, i])), [menu.items]);
  const shown = menu.items.filter(
    (i) => (!cat || i.categoryId === cat) && (!q.trim() || `${i.nameEn} ${i.nameAr} ${i.nameUr}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const linePrice = (l: CartLine) => {
    const it = itemById.get(l.id);
    if (!it) return 0;
    const p = l.portion ? it.portions.find((x) => x.id === l.portion) : null;
    return (p ? p.price : it.price) * l.qty;
  };
  const subtotal = Math.round(cart.reduce((n, l) => n + linePrice(l), 0) * 100) / 100;

  function add(it: MenuItem, portion: string | null) {
    if (!it.inStock) return;
    unlockAudio();
    setPickFor(null);
    setCart((c) => {
      const key = `${it.id}|${portion ?? ""}|`;
      const hit = c.find((l) => l.key === key);
      if (hit) return c.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + 1) } : l));
      return [...c, { key, id: it.id, portion, spice: null, qty: 1 }];
    });
  }
  const bump = (key: string, by: number) => setCart((c) => c.flatMap((l) => (l.key !== key ? [l] : l.qty + by <= 0 ? [] : [{ ...l, qty: Math.min(20, l.qty + by) }])));
  const setSpice = (key: string, spice: SpiceLevel | null) =>
    setCart((c) => {
      const line = c.find((l) => l.key === key);
      if (!line) return c;
      const nk = `${line.id}|${line.portion ?? ""}|${spice ?? ""}`;
      const other = c.find((l) => l.key === nk && l.key !== key);
      if (other) return c.filter((l) => l.key !== key).map((l) => (l.key === nk ? { ...l, qty: Math.min(20, l.qty + line.qty) } : l));
      return c.map((l) => (l.key === key ? { ...l, spice, key: nk } : l));
    });

  function reset() {
    setCart([]);
    setNote("");
    setName("");
    setAddingTo(null);
  }

  async function send() {
    if (busy || !cart.length) return;
    if (mode === "table" && !addingTo && !tableId) return show(t.counterPickTable);
    setBusy(true);
    const items = cart.map((l) => ({ id: l.id, qty: l.qty, ...(l.portion ? { portion: l.portion } : {}), ...(l.spice ? { spice: l.spice } : {}) }));
    const body = addingTo
      ? { target: "session", sessionId: addingTo.id, items, note }
      : mode === "takeaway"
        ? { target: "takeaway", name, items, note }
        : { target: "table", tableId, items, note };
    const { ok, out } = await post("/api/host/counter", body);
    setBusy(false);
    if (!ok) return show(errText(out.error));
    const tableNo = data.tables.find((x) => x.id === tableId)?.number ?? "";
    if (addingTo) show(fmt(t.counterSentMore, { n: addingTo.number }));
    else if (mode === "takeaway") {
      show(fmt(t.counterSentTakeaway, { n: Number(out.takeawayNo ?? 0) }));
      setCreated({ id: String(out.sessionId), number: Number(out.takeawayNo ?? 0) });
    } else show(fmt(t.counterSentTable, { n: tableNo }));
    reset();
    await refresh();
  }

  async function pay(card: TakeawayCard, method: PayMethod, extras: PaidExtras) {
    const { ok, out } = await post("/api/host/bills", { sessionId: card.id, method, ...extras });
    if (!ok) show(d[`billErr_${String(out.error)}`] ?? t.errorGeneric);
    else show(fmt(t.counterToastPaid, { r: String(out.receiptNo ?? "") }) + (out.loyaltyError ? ` · ${d[`loyErr_${String(out.loyaltyError)}`] ?? ""}` : ""));
    await refresh();
    return ok;
  }

  async function act(card: TakeawayCard, action: "collect" | "cancel") {
    const { ok, out } = await post(`/api/host/counter/${card.id}`, { action });
    if (!ok) show(errText(out.error));
    else show(fmt(action === "collect" ? t.counterToastCollected : t.counterToastCancelled, { n: card.number }));
    await refresh();
  }

  const mins = (at: number) => Math.max(0, Math.floor((now - at) / 60_000));

  return (
    <main id="main" className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6 grid lg:grid-cols-[1fr_360px] gap-5">
      {/* New order */}
      <section className="space-y-3 min-w-0" aria-labelledby="counter-new">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="counter-new" className="display text-2xl font-semibold">
            {addingTo ? fmt(t.counterAddingTo, { n: addingTo.number }) : t.counterNew}
          </h1>
          {addingTo ? (
            <button type="button" onClick={() => setAddingTo(null)} className="text-xs font-semibold text-ember hover:underline">
              {t.counterStopAdding}
            </button>
          ) : (
            <div role="radiogroup" className="flex bg-white border border-line rounded-xl p-1 text-xs font-semibold">
              {(["takeaway", "table"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`px-3 py-1.5 rounded-lg ${mode === m ? "bg-ink text-white" : "text-stone-600"}`}
                >
                  {m === "takeaway" ? t.counterTakeaway : t.counterForTable}
                </button>
              ))}
            </div>
          )}
        </div>

        {!addingTo && (
          <div className="grid sm:grid-cols-2 gap-2">
            {mode === "takeaway" ? (
              <input className={input} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={t.counterName} aria-label={t.counterName} />
            ) : (
              <select className={input} value={tableId} onChange={(e) => setTableId(e.target.value)} aria-label={t.counterPickTable}>
                <option value="">{t.counterPickTable}</option>
                {data.tables.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.number}
                    {x.busy ? ` · ${t.counterSeated}` : ""}
                  </option>
                ))}
              </select>
            )}
            <input className={input} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={t.counterNote} aria-label={t.counterNote} />
          </div>
        )}
        {addingTo && <input className={input} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={t.counterNote} aria-label={t.counterNote} />}

        <div className="flex flex-wrap gap-2 items-center">
          <label className="relative flex-1 min-w-48">
            <Search className="w-4 h-4 absolute top-2.5 start-3 text-stone-400" aria-hidden />
            <input className={`${input} ps-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.counterSearch} aria-label={t.counterSearch} />
          </label>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[{ id: "", label: t.counterAllCats }, ...menu.categories.map((c) => ({ id: c.id, label: tr(c, "name", locale) }))].map((c) => (
            <button
              key={c.id || "all"}
              type="button"
              onClick={() => setCat(c.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border ${cat === c.id ? "bg-ember text-white border-ember" : "bg-white border-line text-stone-700"}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
          {shown.map((it) => (
            <div key={it.id} className={`rounded-xl border p-2.5 bg-white ${it.inStock ? "border-line" : "border-line opacity-50"}`}>
              <button
                type="button"
                disabled={!it.inStock}
                onClick={() => (it.portions.length ? setPickFor(pickFor === it.id ? null : it.id) : add(it, null))}
                className="w-full text-start disabled:cursor-not-allowed"
              >
                <span className="block text-sm font-semibold leading-tight">{tr(it, "name", locale)}</span>
                <span className="block text-xs text-stone-500 ltr mt-0.5">{it.portions.length ? it.portions.map((p) => money(p.price, cur)).join(" / ") : money(it.price, cur)}</span>
                {!it.inStock && <span className="block text-[10px] font-semibold text-red-700">{t.soldOut}</span>}
              </button>
              {pickFor === it.id && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {it.portions.map((p) => (
                    <button key={p.id} type="button" onClick={() => add(it, p.id)} className="px-2 py-1 rounded-lg bg-ink text-white text-[11px] font-semibold">
                      {p[locale] || p.en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Cart and open takeaways */}
      <aside className="space-y-4">
        <section className="bg-white rounded-2xl border border-line p-3 space-y-2 lg:sticky lg:top-20" aria-label={t.counterNew}>
          {cart.length === 0 ? (
            <p className="text-sm text-stone-500 py-3 text-center">{t.counterCartEmpty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {cart.map((l) => {
                const it = itemById.get(l.id);
                if (!it) return null;
                const p = l.portion ? it.portions.find((x) => x.id === l.portion) : null;
                return (
                  <li key={l.key} className="py-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold min-w-0">
                        {tr(it, "name", locale)}
                        {p ? <span className="text-stone-500 font-semibold"> ({p[locale] || p.en})</span> : null}
                      </span>
                      <span className="text-sm ltr whitespace-nowrap">{money(linePrice(l), cur)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => bump(l.key, -1)} className="w-7 h-7 rounded-lg border border-line flex items-center justify-center" aria-label="-1">
                          {l.qty === 1 ? <Trash2 className="w-3.5 h-3.5" aria-hidden /> : <Minus className="w-3.5 h-3.5" aria-hidden />}
                        </button>
                        <span className="w-6 text-center text-sm font-semibold ltr">{l.qty}</span>
                        <button type="button" onClick={() => bump(l.key, 1)} className="w-7 h-7 rounded-lg border border-line flex items-center justify-center" aria-label="+1">
                          <Plus className="w-3.5 h-3.5" aria-hidden />
                        </button>
                      </div>
                      {it.spiceLevels.length > 0 && (
                        <select
                          value={l.spice ?? ""}
                          onChange={(e) => setSpice(l.key, (e.target.value || null) as SpiceLevel | null)}
                          className="px-2 py-1 rounded-lg border border-line text-xs bg-white"
                          aria-label={t.spiceLbl}
                        >
                          <option value="">{t.spiceLbl}</option>
                          {it.spiceLevels.map((s) => (
                            <option key={s} value={s}>
                              {d[`spice_${s}`] ?? s}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-line pt-2 text-sm font-semibold">
            <span>{fmt(t.counterFood, { amount: "" }).trim()}</span>
            <span className="ltr">{money(subtotal, cur)}</span>
          </div>
          {(mode === "takeaway" || addingTo) && <p className="text-[11px] text-stone-500">{t.counterTaxNote}</p>}
          <button
            type="button"
            onClick={send}
            disabled={busy || !cart.length || (mode === "table" && !addingTo && !tableId)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-ember text-white font-semibold disabled:opacity-50"
          >
            <ChefHat className="w-4 h-4" aria-hidden />
            {t.counterSend}
          </button>
        </section>

        <section className="space-y-2" aria-labelledby="counter-open">
          <h2 id="counter-open" className="font-semibold flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" aria-hidden /> {t.counterOpen}
          </h2>
          {data.takeaways.length === 0 && <p className="text-sm text-stone-500">{t.counterNone}</p>}
          {data.takeaways.map((c) => {
            const paid = c.bill?.status === "paid";
            return (
              <article key={c.id} className={`rounded-2xl border p-3 space-y-2 ${c.stage === "ready" ? "border-emerald-500 bg-emerald-50" : "border-line bg-white"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="display text-xl font-semibold">
                      <bdi>#{c.number}</bdi> {c.name && <span className="text-sm font-semibold">{c.name}</span>}
                    </p>
                    <p className="text-[11px] text-stone-500 ltr">{mins(c.openedAt)} min</p>
                  </div>
                  <div className="text-end space-y-1">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${c.stage === "ready" ? "bg-emerald-600 text-white" : "bg-amber-100 text-amber-900"}`}>
                      {c.stage === "ready" ? t.counterReady : t.counterCooking}
                    </span>
                    <p className={`text-[11px] font-semibold ${paid ? "text-emerald-800" : "text-red-700"}`}>
                      {paid ? (
                        <>
                          <Check className="inline w-3 h-3" aria-hidden /> {t.counterPaid} <span className="ltr">{money(c.bill?.total ?? 0, cur)}</span>
                        </>
                      ) : (
                        <>
                          {t.counterNotPaid} · <span className="ltr">{fmt(t.counterFood, { amount: money(c.foodTotal, cur) })}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-stone-700">
                  {c.orders
                    .filter((o) => o.status !== "cancelled")
                    .flatMap((o) => o.items)
                    .map((l) => `${l.qty}× ${tr(l, "name", locale)}`)
                    .join(", ")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {!paid && canPay && (
                    <button type="button" onClick={() => setPaying(c)} className="px-3 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold">
                      {t.counterPayNow}
                    </button>
                  )}
                  {paid && c.bill?.id && canPay && (
                    <a href={`/dashboard/receipts/${c.bill.id}`} target="_blank" rel="noopener" className="px-3 py-1.5 rounded-lg border border-line text-xs font-semibold">
                      {t.counterReceipt}
                    </a>
                  )}
                  {paid && (
                    <button type="button" onClick={() => act(c, "collect")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                      {t.counterCollect}
                    </button>
                  )}
                  <a href={`/dashboard/counter/slip/${c.id}`} target="_blank" rel="noopener" className="px-3 py-1.5 rounded-lg border border-line text-xs font-semibold flex items-center gap-1">
                    <Printer className="w-3 h-3" aria-hidden /> {t.counterSlip}
                  </a>
                  {!paid && (
                    <>
                      <button type="button" onClick={() => setAddingTo(c)} className="px-3 py-1.5 rounded-lg border border-line text-xs font-semibold">
                        {t.counterAddMore}
                      </button>
                      <button type="button" onClick={() => setCancelling(c)} className="px-3 py-1.5 rounded-lg text-red-700 text-xs font-semibold hover:bg-red-50">
                        {t.counterCancel}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </aside>

      {created && (
        <Modal title={fmt(t.slipTitle, { n: created.number })} onClose={() => setCreated(null)} closeLabel={t.close}>
          <div className="space-y-3">
            <p className="text-sm font-semibold">{t.counterPayAfterSend}</p>
            <div className="flex flex-wrap gap-2">
              {canPay && (
                <button
                  type="button"
                  onClick={() => {
                    const card = data.takeaways.find((x) => x.id === created.id);
                    setCreated(null);
                    if (card) setPaying(card);
                  }}
                  className="px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold"
                >
                  {t.counterPayNow}
                </button>
              )}
              <a href={`/dashboard/counter/slip/${created.id}`} target="_blank" rel="noopener" className="px-4 py-2 rounded-xl border border-line text-sm font-semibold flex items-center gap-1.5">
                <Printer className="w-4 h-4" aria-hidden /> {t.counterSlip}
              </a>
              <button type="button" onClick={() => setCreated(null)} className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-600">
                {t.counterLater}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {paying && (
        <MarkPaidModal
          t={t}
          title={fmt(t.counterMarkPaidTitle, { n: paying.number })}
          country={data.country}
          currency={cur}
          bill={paying.bill?.status === "requested" ? paying.bill : null}
          fallbackTotal={paying.foodTotal}
          locale={locale}
          loyaltyMode={data.loyaltyMode}
          target={{ sessionId: paying.id }}
          onConfirm={(method, extras) => pay(paying, method, extras)}
          onClose={() => setPaying(null)}
        />
      )}

      {cancelling && (
        <Modal title={t.counterCancel} onClose={() => setCancelling(null)} closeLabel={t.close}>
          <p className="text-sm">{fmt(t.counterCancelConfirm, { n: cancelling.number })}</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setCancelling(null)} className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-600">
              <X className="inline w-4 h-4" aria-hidden /> {t.close}
            </button>
            <button
              type="button"
              onClick={() => {
                const c = cancelling;
                setCancelling(null);
                void act(c, "cancel");
              }}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold"
            >
              {t.counterCancel}
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <p role="status" className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-4 z-50 px-4 py-3 rounded-xl bg-ink text-white text-sm font-semibold shadow-xl">
          {toast}
        </p>
      )}
    </main>
  );
}
