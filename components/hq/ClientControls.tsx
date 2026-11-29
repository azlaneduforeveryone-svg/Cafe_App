"use client";

import { useState, useTransition } from "react";
import {
  extendTrialAction,
  removeTwoFactorAction,
  resetEmailAction,
  setCompAction,
  setSuspendedAction,
  signOutAction,
  type HelpResult,
} from "@/app/hq/(console)/clients/actions";

const ERR: Record<string, string> = {
  bad_days: "Choose between 1 and 90 days.",
  reason: "Write the reason first (at least a short sentence).",
  not_found: "Not found. Refresh the page.",
  demo: "The demo restaurant can't be suspended.",
  protected: "This login can't be changed from HQ (HQ, owner or demo login).",
  phone_login: "This is a mobile login with no mailbox. Ask the restaurant's manager to send them a new invite link.",
  no_factor: "This login has no two-factor to remove.",
  rate_limited: "Too many emails for this address. Try again in an hour.",
};
const errText = (e: string) => ERR[e] ?? "Something went wrong. Try again.";
const input = "px-3 py-2 rounded-xl bg-white border border-line text-sm focus:outline-none focus:ring-2 focus:ring-ember";
const btn = "px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50";

function useRun() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (p: Promise<HelpResult>, after?: () => void) =>
    start(async () => {
      const r = await p;
      setMsg(r.ok ? { ok: true, text: r.text } : { ok: false, text: errText(r.error) });
      if (r.ok) after?.();
    });
  const note = msg && (
    <p role={msg.ok ? "status" : "alert"} className={`text-xs font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
      {msg.text}
    </p>
  );
  return { pending, run, note };
}

/** Trial, free Pro and suspension for one restaurant (permission: Subscriptions). */
export function SubscriptionControls({ id, comp, suspended, demo }: { id: string; comp: boolean; suspended: boolean; demo: boolean }) {
  const { pending, run, note } = useRun();
  const [open, setOpen] = useState<"comp" | "suspend" | null>(null);

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <form action={(f) => run(extendTrialAction(f))} className="flex items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs font-bold" htmlFor={`days-${id}`}>
            Extend trial by
          </label>
          <select id={`days-${id}`} name="days" defaultValue="7" className={input}>
            {[7, 14, 30, 60, 90].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
          <button disabled={pending} className={`${btn} bg-ink text-white`}>
            Extend
          </button>
        </form>
        {comp ? (
          <form action={(f) => run(setCompAction(f))}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="on" value="0" />
            <button disabled={pending} className={`${btn} border border-line`}>
              Remove free Pro
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setOpen("comp")} className={`${btn} border border-line`}>
            Give free Pro
          </button>
        )}
        {suspended ? (
          <form action={(f) => run(setSuspendedAction(f))}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="on" value="0" />
            <button disabled={pending} className={`${btn} bg-emerald-600 text-white`}>
              Restore restaurant
            </button>
          </form>
        ) : (
          !demo && (
            <button type="button" onClick={() => setOpen("suspend")} className={`${btn} bg-red-600 text-white`}>
              Suspend
            </button>
          )
        )}
      </div>

      {open && (
        <form
          action={(f) => run(open === "comp" ? setCompAction(f) : setSuspendedAction(f), () => setOpen(null))}
          className="p-3 rounded-xl bg-cream border border-line space-y-2"
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="on" value="1" />
          <p className="text-xs font-bold">
            {open === "comp"
              ? "Free Pro has no end date. It stays until someone removes it."
              : "Suspending closes the app for this restaurant's staff, and guests see \"not found\". Data and invoices are kept."}
          </p>
          <input name="reason" required minLength={3} maxLength={300} placeholder="Reason (saved in the audit log)" aria-label="Reason" className={`${input} w-full`} />
          <div className="flex gap-2">
            <button disabled={pending} className={`${btn} ${open === "comp" ? "bg-ink" : "bg-red-600"} text-white`}>
              {open === "comp" ? "Give free Pro" : "Suspend now"}
            </button>
            <button type="button" onClick={() => setOpen(null)} className={`${btn} text-stone-600`}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {note}
    </div>
  );
}

/** Reset email, sign out everywhere, remove a lost-phone 2FA (permission: Account help). */
export function AccountHelp({ id, userId, name, phone, mfa }: { id: string; userId: string; name: string; phone: boolean; mfa: boolean }) {
  const { pending, run, note } = useRun();
  const [open, setOpen] = useState<"signout" | "mfa" | null>(null);

  return (
    <div className="space-y-2 max-w-md">
      <div className="flex flex-wrap gap-2 justify-end">
        {!phone && (
          <form
            action={(f) => {
              if (window.confirm(`Send a password reset email to ${name}'s own address?`)) run(resetEmailAction(f));
            }}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="userId" value={userId} />
            <button disabled={pending} className={`${btn} border border-line`}>
              Send reset email
            </button>
          </form>
        )}
        <button type="button" onClick={() => setOpen("signout")} className={`${btn} border border-line`}>
          Sign out everywhere
        </button>
        {mfa && (
          <button type="button" onClick={() => setOpen("mfa")} className={`${btn} bg-red-600 text-white`}>
            Remove 2FA
          </button>
        )}
      </div>
      {open && (
        <form action={(f) => run(open === "mfa" ? removeTwoFactorAction(f) : signOutAction(f), () => setOpen(null))} className="p-3 rounded-xl bg-cream border border-line space-y-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="userId" value={userId} />
          <p className="text-xs font-bold">
            {open === "mfa"
              ? `Only after you have confirmed it is really ${name} (for example, a call to the number on file and their account email). Their next login will be password only.`
              : `${name} will be logged out on every phone, tablet and computer.`}
          </p>
          <input
            name="reason"
            required={open === "mfa"}
            minLength={open === "mfa" ? 10 : 0}
            maxLength={300}
            placeholder={open === "mfa" ? "How you confirmed it's them (saved in the audit log)" : "Reason (optional, saved in the audit log)"}
            aria-label="Reason"
            className={`${input} w-full`}
          />
          <div className="flex gap-2">
            <button disabled={pending} className={`${btn} ${open === "mfa" ? "bg-red-600" : "bg-ink"} text-white`}>
              {open === "mfa" ? "Remove 2FA" : "Sign out everywhere"}
            </button>
            <button type="button" onClick={() => setOpen(null)} className={`${btn} text-stone-600`}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {note}
    </div>
  );
}
