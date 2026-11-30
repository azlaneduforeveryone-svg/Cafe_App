"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelRequestAction, createRequestAction, creditNoteAction, emailDocAction, requestPaidAction, type DocResult } from "@/app/hq/(console)/invoices/actions";

const ERR: Record<string, string> = {
  fields: "Check the fields and try again.",
  bad_email: "Enter a valid email address.",
  email_off: "Email sending isn't set up (RESEND_API_KEY missing).",
  email_failed: "The email couldn't be sent. Try again.",
  not_found: "Not found. Refresh the page.",
  not_open: "This payment request is no longer open. Refresh the page.",
  reason: "Write a reason first.",
  bad_amount: "Enter an amount above zero.",
  over_invoice_total: "That is more than what is left to credit on this invoice.",
  invoice_not_paid: "Only paid invoices can be credited.",
  restaurant_not_found: "Restaurant not found.",
  invalid: "Check the amount, months and currency.",
};
const errText = (e: string) => ERR[e] ?? "Something went wrong. Try again.";
const input = "px-3 py-2 rounded-xl bg-white border border-line text-sm focus:outline-none focus:ring-2 focus:ring-ember";
const btn = "px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50";

function useRun() {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<DocResult | null>(null);
  const run = (p: Promise<DocResult>, after?: () => void) =>
    start(async () => {
      const r = await p;
      setRes(r);
      if (r.ok) after?.();
    });
  const note = res && (
    <p role={res.ok ? "status" : "alert"} className={`text-xs font-semibold ${res.ok ? "text-emerald-700" : "text-red-700"}`}>
      {res.ok ? res.text : errText(res.error)}
      {res.ok && res.href && (
        <Link href={res.href} className="ms-2 underline">
          Open
        </Link>
      )}
    </p>
  );
  return { pending, run, note };
}

/** Email an invoice, payment request or credit note (to the address on file, or another one). */
export function EmailDoc({ kind, id, defaultTo }: { kind: "invoice" | "request" | "credit"; id: string; defaultTo: string }) {
  const { pending, run, note } = useRun();
  return (
    <form action={(f) => run(emailDocAction(f))} className="space-y-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        <input name="to" type="email" required defaultValue={defaultTo} placeholder="name@example.com" aria-label="Send to" className={`${input} min-w-64`} />
        <button disabled={pending} className={`${btn} bg-ink text-white`}>
          {pending ? "Sending..." : "Send by email"}
        </button>
      </div>
      {note}
    </form>
  );
}

export function CreditNoteForm({ invoiceId, left, currency }: { invoiceId: string; left: number; currency: string }) {
  const { pending, run, note } = useRun();
  const [open, setOpen] = useState(false);
  if (left <= 0) return <p className="text-xs text-stone-500">This invoice is fully credited.</p>;
  return (
    <div className="space-y-2">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${btn} border border-line`}>
          Issue a credit note
        </button>
      ) : (
        <form
          action={(f) => {
            if (window.confirm("Issue this credit note? It can't be edited or deleted afterwards.")) run(creditNoteAction(f), () => setOpen(false));
          }}
          className="p-3 rounded-xl bg-cream border border-line space-y-2"
        >
          <input type="hidden" name="invoiceId" value={invoiceId} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold" htmlFor="cn-amount">
              Amount ({currency}, up to {left.toFixed(2)})
            </label>
            <input id="cn-amount" name="amount" type="number" step="0.01" min="0.01" max={left} defaultValue={left.toFixed(2)} required className={`${input} w-36`} />
          </div>
          <input name="reason" required minLength={3} maxLength={300} placeholder="Reason, e.g. refund for unused months" aria-label="Reason" className={`${input} w-full`} />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" name="endPro" className="accent-ember" /> Also end this restaurant&apos;s paid Pro time now
          </label>
          <div className="flex gap-2">
            <button disabled={pending} className={`${btn} bg-ember text-white`}>
              Issue credit note
            </button>
            <button type="button" onClick={() => setOpen(false)} className={`${btn} text-stone-600`}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {note}
    </div>
  );
}

export function RequestActions({ id }: { id: string }) {
  const { pending, run, note } = useRun();
  const [cancel, setCancel] = useState(false);
  return (
    <div className="space-y-2">
      <form
        action={(f) => {
          if (window.confirm("Money received? This issues the tax invoice and extends Pro. It can't be undone (only credited).")) run(requestPaidAction(f));
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input type="hidden" name="id" value={id} />
        <label className="text-xs font-bold" htmlFor="pay-method">
          Received by
        </label>
        <select id="pay-method" name="method" className={input}>
          <option value="bank_transfer">Bank transfer</option>
          <option value="cash">Cash</option>
          <option value="cheque">Cheque</option>
          <option value="other">Other</option>
        </select>
        <button disabled={pending} className={`${btn} bg-emerald-600 text-white`}>
          Mark paid
        </button>
        <button type="button" onClick={() => setCancel(true)} className={`${btn} text-red-700`}>
          Cancel request
        </button>
      </form>
      {cancel && (
        <form action={(f) => run(cancelRequestAction(f), () => setCancel(false))} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={id} />
          <input name="reason" required minLength={3} maxLength={300} placeholder="Why it is cancelled" aria-label="Reason" className={`${input} min-w-64`} />
          <button disabled={pending} className={`${btn} bg-red-600 text-white`}>
            Cancel it
          </button>
        </form>
      )}
      {note}
    </div>
  );
}

export function NewRequestForm({ restaurants, prices }: { restaurants: { id: string; name: string; slug: string; country: string }[]; prices: Record<string, { pro: number; currency: string }> }) {
  const { pending, run, note } = useRun();
  const [rid, setRid] = useState("");
  const [months, setMonths] = useState(1);
  const country = restaurants.find((r) => r.id === rid)?.country ?? "PK";
  const p = prices[country] ?? prices.PK;
  return (
    <form action={(f) => run(createRequestAction(f))} className="p-4 rounded-2xl bg-white border border-line space-y-3 max-w-2xl">
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-xs font-bold">Restaurant</span>
          <select name="restaurantId" required value={rid} onChange={(e) => setRid(e.target.value)} className={`${input} w-full`}>
            <option value="">Choose...</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.slug})
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-bold">Months of Pro</span>
          <input name="months" type="number" min={1} max={24} value={months} onChange={(e) => setMonths(Number(e.target.value) || 1)} required className={`${input} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-bold">Amount</span>
          {/* key: the suggested amount follows the restaurant's country and months until edited */}
          <input key={`${country}-${months}`} name="amount" type="number" step="0.01" min="0.01" defaultValue={(p.pro * months).toFixed(2)} required className={`${input} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-bold">Currency</span>
          <input key={country} name="currency" defaultValue={p.currency} maxLength={3} required className={`${input} w-full uppercase`} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-bold">Pay within</span>
          <select name="dueDays" defaultValue="7" className={`${input} w-full`}>
            {[0, 3, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                {d === 0 ? "Today" : `${d} days`}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-bold">Note (optional, printed)</span>
          <input name="note" maxLength={300} className={`${input} w-full`} />
        </label>
      </div>
      <button disabled={pending} className={`${btn} bg-ember text-white`}>
        Create payment request
      </button>
      {note}
    </form>
  );
}
