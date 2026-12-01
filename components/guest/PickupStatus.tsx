"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, ChefHat, ShoppingBag, XCircle } from "lucide-react";
import { GuestFrame } from "./GuestFrame";
import { useLive } from "@/components/useLive";
import { playChime } from "@/lib/chime";
import { fmt, tr } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";
import type { PickupSnapshot } from "@/lib/counter";
import type { Locale } from "@/lib/types";

/** The takeaway customer's page (from the slip QR): number, "preparing" or "ready", items and total. */
export function PickupStatus({ t, locale, token, initial }: { t: Dict; locale: Locale; token: string; initial: PickupSnapshot }) {
  const { data, connected, gone } = useLive(`/api/pickup/${token}`, initial);
  const ready = data.stage === "ready";
  const was = useRef(initial.stage);
  useEffect(() => {
    if (data.stage === "ready" && was.current !== "ready") playChime();
    was.current = data.stage;
  }, [data.stage]);

  const cur = data.currency;
  const lines = data.orders.flatMap((o) => o.items);
  const b = data.bill;
  const Icon = data.stage === "ready" ? CheckCircle2 : data.stage === "collected" ? ShoppingBag : data.stage === "cancelled" ? XCircle : ChefHat;
  const message =
    gone ? t.pickupGone : data.stage === "ready" ? t.pickupReady : data.stage === "collected" ? t.pickupCollected : data.stage === "cancelled" ? t.pickupCancelled : t.pickupCooking;

  return (
    <GuestFrame t={t} locale={locale} restaurant={data.restaurant} ready={ready}>
      <div className="p-5 space-y-5 text-center">
        {!connected && <p role="status" className="text-[11px] font-bold text-amber-700">{t.reconnecting}</p>}
        <Icon className={`w-12 h-12 mx-auto ${ready ? "text-white" : "text-ember"}`} aria-hidden />
        <h1 className="display text-4xl font-extrabold">
          <bdi>{fmt(t.pickupTitle, { n: data.number })}</bdi>
        </h1>
        <p role="status" aria-live="polite" className="text-lg font-bold">
          {message}
        </p>
        {lines.length > 0 && (
          <section className={`text-start rounded-2xl p-4 ${ready ? "bg-emerald-900/30" : "bg-white border border-line"}`}>
            <h2 className="text-xs font-extrabold uppercase tracking-wide mb-2">{t.pickupItems}</h2>
            <ul className="text-sm space-y-1">
              {lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>
                    {l.qty}× {tr(l, "name", locale)}
                    {l.portion ? ` (${l.portion[locale] || l.portion.en})` : ""}
                  </span>
                  <span className="ltr whitespace-nowrap">{money(l.price * l.qty, cur)}</span>
                </li>
              ))}
            </ul>
            {b && (
              <div className="mt-3 pt-2 border-t border-current/20 space-y-0.5 text-sm">
                {b.taxLines.map((x, i) => (
                  <p key={i} className="flex justify-between text-xs opacity-80">
                    <span>
                      {x.name} {x.rate}%
                    </span>
                    <span className="ltr">{money(x.amount, cur)}</span>
                  </p>
                ))}
                <p className="flex justify-between font-extrabold text-base">
                  <span>{t.billTotal}</span>
                  <span className="ltr">{money(b.total, cur)}</span>
                </p>
                <p className="text-xs font-bold">{b.status === "paid" ? t.counterPaid : t.pickupToPay}</p>
              </div>
            )}
          </section>
        )}
      </div>
    </GuestFrame>
  );
}
