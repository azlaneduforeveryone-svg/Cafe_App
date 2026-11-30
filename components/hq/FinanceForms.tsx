"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  accountActiveAction,
  addAccountAction,
  expenseAction,
  journalAction,
  lockAction,
  postAllPkrAction,
  postDocumentAction,
  reverseAction,
  type FinResult,
} from "@/app/hq/(console)/finance/actions";

type Acc = { id: string; code: string; name: string; type: string };

const ERR: Record<string, string> = {
  fields: "Check the fields and try again.",
  bad_date: "Choose a valid date.",
  bad_rate: "Enter the exchange rate to PKR (PKR itself is always 1).",
  period_locked: "That date is in a locked period. Use a later date, or ask the owner to move the lock.",
  two_lines_needed: "A journal needs at least two lines with amounts.",
  not_balanced: "Debits and credits must be equal.",
  bad_account: "One of the accounts is missing or switched off.",
  already_posted: "Already posted. Refresh the page.",
  already_reversed: "This journal has already been reversed.",
  memo: "Write a short description (at least 3 characters).",
  code_taken: "That account code is already used.",
  system_account: "This account is used by automatic postings and can't be switched off.",
  receipt_type: "Receipts must be PDF, JPG, PNG or WebP.",
  receipt_too_big: "Receipts can be up to 3 MB.",
  upload_failed: "The receipt couldn't be uploaded. Try again.",
  not_found: "Not found. Refresh the page.",
};
const errText = (e: string) => ERR[e] ?? "Something went wrong. Try again.";
const input = "px-3 py-2 rounded-xl bg-white border border-line text-sm focus:outline-none focus:ring-2 focus:ring-ember";
const btn = "px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50";

function useRun() {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<FinResult | null>(null);
  const run = (p: Promise<FinResult>, after?: () => void) =>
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

function AccSelect({ name, accounts, defaultValue, label }: { name: string; accounts: Acc[]; defaultValue?: string; label: string }) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} required aria-label={label} className={input}>
      <option value="" disabled>
        {label}
      </option>
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.code} {a.name}
        </option>
      ))}
    </select>
  );
}

/** One invoice or credit note waiting to be posted. */
export function PostRow({ kind, id, date, currency, moneyAccounts, defaultAccount }: { kind: string; id: string; date: string; currency: string; moneyAccounts: Acc[]; defaultAccount: string }) {
  const { pending, run, note } = useRun();
  return (
    <form action={(f) => run(postDocumentAction(f))} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input name="date" type="date" defaultValue={date} required aria-label="Posting date" className={input} />
      {currency !== "PKR" && <input name="fx" type="number" step="0.000001" min="0.000001" required placeholder={`PKR per 1 ${currency}`} aria-label={`PKR per 1 ${currency}`} className={`${input} w-36`} />}
      <AccSelect name="account" accounts={moneyAccounts} defaultValue={defaultAccount} label={kind === "invoice" ? "Received into" : "Refunded from"} />
      <button disabled={pending} className={`${btn} bg-ink text-white`}>
        Post
      </button>
      {note}
    </form>
  );
}

export function PostAllPkr({ count }: { count: number }) {
  const { pending, run, note } = useRun();
  if (!count) return null;
  return (
    <div className="flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(postAllPkrAction())} className={`${btn} bg-ember text-white`}>
        Post all {count} PKR document{count === 1 ? "" : "s"} at their own dates
      </button>
      {note}
    </div>
  );
}

export function ExpenseForm({ expenseAccounts, payAccounts, today }: { expenseAccounts: Acc[]; payAccounts: Acc[]; today: string }) {
  const { pending, run, note } = useRun();
  const [currency, setCurrency] = useState("PKR");
  const [key, setKey] = useState(0);
  return (
    <form key={key} action={(f) => run(expenseAction(f), () => setKey((k) => k + 1))} className="p-4 rounded-2xl bg-white border border-line space-y-3">
      <p className="font-extrabold">Record an expense</p>
      <div className="grid sm:grid-cols-3 gap-2">
        <input name="date" type="date" defaultValue={today} required aria-label="Date" className={input} />
        <input name="vendor" required maxLength={120} placeholder="Paid to (e.g. Vercel)" aria-label="Paid to" className={input} />
        <input name="description" maxLength={300} placeholder="What for (optional)" aria-label="What for" className={input} />
        <AccSelect name="account" accounts={expenseAccounts} label="Expense account" />
        <AccSelect name="paidFrom" accounts={payAccounts} label="Paid from" />
        <div className="flex gap-2">
          <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Amount" aria-label="Amount" className={`${input} w-full`} />
          <select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency" className={input}>
            {["PKR", "SAR", "USD", "EUR", "GBP", "AED"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {currency !== "PKR" && <input name="fx" type="number" step="0.000001" min="0.000001" required placeholder={`PKR per 1 ${currency}`} aria-label="Exchange rate" className={input} />}
        <label className="sm:col-span-2 text-xs">
          <span className="font-bold">Receipt (PDF or photo, up to 3 MB, optional)</span>
          <input name="receipt" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="block mt-1 text-xs" />
        </label>
      </div>
      <button disabled={pending} className={`${btn} bg-ember text-white`}>
        {pending ? "Saving..." : "Record and post"}
      </button>
      {note}
    </form>
  );
}

type Line = { k: number };
export function JournalForm({ accounts, today }: { accounts: Acc[]; today: string }) {
  const { pending, run, note } = useRun();
  const [currency, setCurrency] = useState("PKR");
  const [lines, setLines] = useState<Line[]>([{ k: 1 }, { k: 2 }]);
  const [dr, setDr] = useState<Record<number, number>>({});
  const [cr, setCr] = useState<Record<number, number>>({});
  const sum = (o: Record<number, number>) => Math.round(lines.reduce((s, l) => s + (o[l.k] || 0), 0) * 100) / 100;
  const diff = Math.round((sum(dr) - sum(cr)) * 100) / 100;
  return (
    <form action={(f) => run(journalAction(f))} className="p-4 rounded-2xl bg-white border border-line space-y-3">
      <div className="grid sm:grid-cols-4 gap-2">
        <input name="date" type="date" defaultValue={today} required aria-label="Date" className={input} />
        <input name="memo" required minLength={3} maxLength={300} placeholder="Description, e.g. Owner capital introduced" aria-label="Description" className={`${input} sm:col-span-2`} />
        <div className="flex gap-2">
          <select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency" className={input}>
            {["PKR", "SAR", "USD", "EUR", "GBP", "AED"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {currency !== "PKR" && <input name="fx" type="number" step="0.000001" min="0.000001" required placeholder="PKR per 1" aria-label="Exchange rate" className={`${input} w-28`} />}
        </div>
      </div>
      <table className="w-full text-xs">
        <thead className="text-stone-500">
          <tr>
            <th className="text-start font-bold py-1">Account</th>
            <th className="text-start font-bold py-1">Debit ({currency})</th>
            <th className="text-start font-bold py-1">Credit ({currency})</th>
            <th className="text-start font-bold py-1">Line note</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.k}>
              <td className="py-1 pe-2">
                <AccSelect name="line_account" accounts={accounts} label="Account" />
              </td>
              <td className="py-1 pe-2">
                <input name="line_debit" type="number" step="0.01" min="0" onChange={(e) => setDr({ ...dr, [l.k]: Number(e.target.value) || 0 })} aria-label="Debit" className={`${input} w-32`} />
              </td>
              <td className="py-1 pe-2">
                <input name="line_credit" type="number" step="0.01" min="0" onChange={(e) => setCr({ ...cr, [l.k]: Number(e.target.value) || 0 })} aria-label="Credit" className={`${input} w-32`} />
              </td>
              <td className="py-1 pe-2">
                <input name="line_desc" maxLength={200} aria-label="Line note" className={`${input} w-full`} />
              </td>
              <td>
                {lines.length > 2 && (
                  <button type="button" onClick={() => setLines(lines.filter((x) => x.k !== l.k))} className="text-stone-400 hover:text-red-600 font-bold px-2" aria-label="Remove line">
                    ×
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setLines([...lines, { k: Math.max(...lines.map((x) => x.k)) + 1 }])} className={`${btn} border border-line`}>
          Add line
        </button>
        <span className={`text-xs font-bold ${diff === 0 ? "text-emerald-700" : "text-red-700"}`}>
          Debits {sum(dr).toFixed(2)} · Credits {sum(cr).toFixed(2)} {diff === 0 ? "· balanced" : `· difference ${diff.toFixed(2)}`}
        </span>
        <button disabled={pending || diff !== 0 || sum(dr) === 0} className={`${btn} bg-ember text-white`}>
          Post journal
        </button>
      </div>
      {note}
    </form>
  );
}

export function ReverseForm({ id, today }: { id: string; today: string }) {
  const { pending, run, note } = useRun();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${btn} border border-line`}>
          Reverse this journal
        </button>
      ) : (
        <form action={(f) => run(reverseAction(f), () => setOpen(false))} className="flex flex-wrap gap-2 p-3 rounded-xl bg-cream border border-line">
          <input type="hidden" name="id" value={id} />
          <input name="date" type="date" defaultValue={today} required aria-label="Reversal date" className={input} />
          <input name="reason" required minLength={3} maxLength={200} placeholder="Why it is reversed" aria-label="Reason" className={`${input} min-w-64`} />
          <button disabled={pending} className={`${btn} bg-red-600 text-white`}>
            Post reversal
          </button>
          <button type="button" onClick={() => setOpen(false)} className={`${btn} text-stone-600`}>
            Cancel
          </button>
        </form>
      )}
      {note}
    </div>
  );
}

export function AccountForm() {
  const { pending, run, note } = useRun();
  return (
    <form action={(f) => run(addAccountAction(f))} className="flex flex-wrap items-center gap-2">
      <input name="code" required pattern="[0-9]{3,6}" placeholder="Code, e.g. 6020" aria-label="Code" className={`${input} w-32`} />
      <input name="name" required minLength={2} maxLength={80} placeholder="Account name" aria-label="Name" className={input} />
      <select name="type" required defaultValue="expense" aria-label="Type" className={input}>
        {["asset", "liability", "equity", "income", "expense"].map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <button disabled={pending} className={`${btn} bg-ink text-white`}>
        Add account
      </button>
      {note}
    </form>
  );
}

export function AccountToggle({ id, active }: { id: string; active: boolean }) {
  const { pending, run, note } = useRun();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(accountActiveAction(id, !active))} className="text-xs font-bold text-ember hover:underline">
        {active ? "Switch off" : "Switch on"}
      </button>
      {note}
    </span>
  );
}

export function LockForm({ current }: { current: string | null }) {
  const { pending, run, note } = useRun();
  return (
    <form action={(f) => run(lockAction(f))} className="flex flex-wrap items-center gap-2">
      <label className="text-xs font-bold" htmlFor="lock-date">
        Lock books up to and including
      </label>
      <input id="lock-date" name="date" type="date" defaultValue={current ?? ""} className={input} />
      <button disabled={pending} className={`${btn} bg-ink text-white`}>
        Save lock
      </button>
      {note}
    </form>
  );
}
