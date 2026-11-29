"use client";

import { useState, useTransition } from "react";
import { addMemberAction, setActiveAction, setupLinkAction, updateMemberAction, type TeamResult } from "@/app/hq/(console)/team/actions";
import type { TeamMember, SetupLink } from "@/lib/hqTeam";

type PermInfo = { key: string; label: string; help: string };

const ERR: Record<string, string> = {
  fields: "Enter a name and a valid email.",
  is_owner: "That is the owner's login. The owner already has every permission.",
  restaurant_login: "That email is a restaurant login. Use a separate company email for HQ.",
  already_member: "That person is already on the team.",
  link_failed: "Couldn't create the set-password link. Try again.",
  inactive: "Switch the person on first.",
  not_found: "Not found. Refresh the page.",
};
const errText = (e: string) => ERR[e] ?? "Something went wrong. Try again.";
const input = "px-3 py-2 rounded-xl bg-white border border-line text-sm focus:outline-none focus:ring-2 focus:ring-ember";

function Perms({ perms, checked }: { perms: PermInfo[]; checked: string[] }) {
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      {perms.map((p) => (
        <label key={p.key} className="flex items-start gap-2 p-2 rounded-lg bg-cream border border-line cursor-pointer">
          <input type="checkbox" name="perms" value={p.key} defaultChecked={checked.includes(p.key)} className="mt-0.5 accent-ember" />
          <span>
            <span className="font-bold">{p.label}</span>
            <span className="block text-[11px] text-stone-500">{p.help}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

function LinkBox({ link, onClose }: { link: SetupLink; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
      <p className="font-bold">Send {link.name} this set-password link. It works once, within 1 hour.</p>
      <code className="block bg-white border border-line rounded-lg px-2 py-1.5 text-xs break-all select-all">{link.link}</code>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(link.link).then(() => setCopied(true))}
          className="px-3 py-1.5 rounded-lg bg-ink text-white text-xs font-bold"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a href={link.mailto} className="px-3 py-1.5 rounded-lg border border-line bg-white text-xs font-bold">
          Email it to {link.email}
        </a>
        <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg text-xs font-bold text-stone-600">
          Done
        </button>
      </div>
    </div>
  );
}

export function TeamAdmin({ team, perms }: { team: TeamMember[]; perms: PermInfo[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<SetupLink | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const label = (k: string) => perms.find((p) => p.key === k)?.label ?? k;

  const run = (p: Promise<TeamResult>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await p;
      if (r.ok) {
        setMsg({ ok: true, text: ok });
        if (r.link) setLink(r.link);
        after?.();
      } else setMsg({ ok: false, text: errText(r.error) });
    });

  return (
    <div className="space-y-4 max-w-4xl">
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
      {link && <LinkBox link={link} onClose={() => setLink(null)} />}

      {adding ? (
        <form
          action={(f) => run(addMemberAction(f), "Added. Send the link below.", () => setAdding(false))}
          className="p-4 rounded-2xl bg-white border border-line space-y-3"
        >
          <p className="font-extrabold">Add an employee</p>
          <div className="flex flex-wrap gap-2">
            <input name="name" required maxLength={80} placeholder="Full name" aria-label="Full name" className={input} />
            <input name="email" required type="email" maxLength={120} placeholder="name@tableandbell.com" aria-label="Email" className={`${input} min-w-64`} />
          </div>
          <Perms perms={perms} checked={[]} />
          <div className="flex gap-2">
            <button disabled={pending} className="px-4 py-2 rounded-xl bg-ember text-white text-xs font-extrabold disabled:opacity-60">
              Add and create link
            </button>
            <button type="button" onClick={() => setAdding(false)} className="px-3 py-2 rounded-xl text-xs font-bold text-stone-600">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">
          Add an employee
        </button>
      )}

      {team.length === 0 ? (
        <p className="text-stone-500">No employees yet.</p>
      ) : (
        <ul className="space-y-2">
          {team.map((m) => (
            <li key={m.userId} className={`p-4 rounded-2xl border ${m.active ? "bg-white border-line" : "bg-stone-50 border-stone-200"}`}>
              {editing === m.userId ? (
                <form action={(f) => run(updateMemberAction(f), "Saved.", () => setEditing(null))} className="space-y-3">
                  <input type="hidden" name="userId" value={m.userId} />
                  <input name="name" defaultValue={m.name} maxLength={80} aria-label="Full name" className={input} />
                  <Perms perms={perms} checked={m.perms} />
                  <div className="flex gap-2">
                    <button disabled={pending} className="px-4 py-2 rounded-xl bg-ember text-white text-xs font-extrabold disabled:opacity-60">
                      Save
                    </button>
                    <button type="button" onClick={() => setEditing(null)} className="px-3 py-2 rounded-xl text-xs font-bold text-stone-600">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      {m.name} <span className="font-normal text-stone-500">{m.email}</span>
                      {!m.active && <span className="ms-2 px-2 py-0.5 rounded-full bg-stone-200 text-[10px] font-extrabold">OFF</span>}
                    </p>
                    <p className="text-xs text-stone-600 mt-1">{m.perms.length ? m.perms.map(label).join(", ") : "No access ticked"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setEditing(m.userId)} className="px-3 py-1.5 rounded-lg border border-line text-xs font-bold">
                      Edit access
                    </button>
                    {m.active && (
                      <button type="button" disabled={pending} onClick={() => run(setupLinkAction(m.userId), "New link created.")} className="px-3 py-1.5 rounded-lg border border-line text-xs font-bold">
                        New set-password link
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        if (m.active && !window.confirm(`Switch off ${m.name}? HQ closes for them now and every device is signed out.`)) return;
                        run(setActiveAction(m.userId, !m.active), m.active ? `${m.name} is switched off.` : `${m.name} is switched on.`);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${m.active ? "bg-red-600 text-white" : "bg-emerald-600 text-white"}`}
                    >
                      {m.active ? "Switch off" : "Switch on"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
