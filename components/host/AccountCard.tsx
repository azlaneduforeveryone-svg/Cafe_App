"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import type { Dict } from "@/lib/i18n";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";

const input = "w-full px-3.5 py-2.5 rounded-xl bg-white border border-line text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ember";

/** Change your own password, or sign out of every device. */
export function AccountCard({ t, demo, mfaOn }: { t: Dict; demo: boolean; mfaOn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  async function change(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current: f.get("current"), password: f.get("password") }),
    }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    setBusy(false);
    if (res?.ok) {
      form.reset();
      return setMsg({ ok: true, text: t.acctSaved });
    }
    const text =
      out.error === "wrong_password"
        ? t.acctWrong
        : out.error === "weak_password"
          ? t.errWeakPassword
          : out.error === "rate_limited"
            ? t.errRateLimit
            : out.error === "demo_locked"
              ? t.acctDemo
              : t.errorGeneric;
    setMsg({ ok: false, text });
  }

  async function signOutAll() {
    setBusy(true);
    const res = await fetch("/api/auth/logout-all", { method: "POST" }).catch(() => null);
    if (res?.ok) {
      router.push("/login");
      router.refresh();
      return;
    }
    setBusy(false);
    setConfirmAll(false);
    setMsg({ ok: false, text: res?.status === 403 ? t.acctDemo : t.errorGeneric });
  }

  return (
    <section className="bg-white rounded-3xl border border-line p-5 space-y-4">
      <div>
        <h2 className="font-semibold flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-ember" aria-hidden />
          {t.acctTitle}
        </h2>
        <p className="text-sm text-stone-500 mt-0.5">{demo ? t.acctDemo : t.acctSub}</p>
      </div>

      <form onSubmit={change} className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="block text-xs font-semibold text-stone-700 mb-1">{t.acctCurrent}</span>
          <input name="current" type="password" required autoComplete="current-password" dir="ltr" disabled={demo} className={input} />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-stone-700 mb-1">{t.acctNew}</span>
          <input name="password" type="password" required minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} autoComplete="new-password" dir="ltr" disabled={demo} className={input} />
          <span className="block text-[11px] text-stone-500 mt-1">{t.passwordHelp}</span>
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy || demo} className="px-4 py-2.5 rounded-xl bg-ink text-white text-xs font-semibold disabled:opacity-50">
            {t.acctSave}
          </button>
        </div>
      </form>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}

      <TwoFactor t={t} demo={demo} initialOn={mfaOn} />

      <div className="border-t border-line pt-4">
        {confirmAll ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">{t.acctSignOutConfirm}</span>
            <button type="button" onClick={() => setConfirmAll(false)} className="px-3 py-1.5 rounded-lg font-semibold text-stone-600 hover:bg-cream">
              {t.acctCancel}
            </button>
            <button type="button" disabled={busy} onClick={signOutAll} className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold disabled:opacity-60">
              {t.acctConfirmYes}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={demo}
              onClick={() => setConfirmAll(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden />
              {t.acctSignOutAll}
            </button>
            <p className="text-[11px] text-stone-500 mt-1.5">{t.acctSignOutAllHelp}</p>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Two-factor login (QA report SEC-07): add an authenticator app, confirm with its first code.
 * Turning it off needs a current code too.
 */
function TwoFactor({ t, demo, initialOn }: { t: Dict; demo: boolean; initialOn: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initialOn);
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const errText = (e?: string) =>
    e === "wrong_code" ? t.mfaWrong : e === "rate_limited" ? t.errRateLimit : e === "demo_locked" ? t.acctDemo : t.errorGeneric;

  async function post(url: string, body?: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as Record<string, string>) : {};
    return { ok: !!res?.ok, out };
  }

  async function start() {
    setBusy(true);
    setMsg(null);
    const r = await post("/api/auth/mfa/enroll");
    setBusy(false);
    if (r.ok) setSetup({ factorId: r.out.factorId, qr: r.out.qr, secret: r.out.secret });
    else setMsg({ ok: false, text: errText(r.out.error) });
  }

  async function confirm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!setup) return;
    setBusy(true);
    const r = await post("/api/auth/mfa/verify", { factorId: setup.factorId, code: new FormData(e.currentTarget).get("code") });
    setBusy(false);
    if (r.ok) {
      setOn(true);
      setSetup(null);
      setMsg({ ok: true, text: t.mfaOnDone });
      router.refresh(); // pages that need two-factor (HQ) open now
    } else setMsg({ ok: false, text: errText(r.out.error) });
  }

  async function turnOff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const r = await post("/api/auth/mfa/remove", { code: new FormData(e.currentTarget).get("code") });
    setBusy(false);
    if (r.ok) {
      setOn(false);
      setTurningOff(false);
      setMsg({ ok: true, text: t.mfaOffDone });
    } else setMsg({ ok: false, text: errText(r.out.error) });
  }

  const codeInput = (
    <input
      name="code"
      required
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]{6,7}"
      maxLength={7}
      dir="ltr"
      placeholder="123456"
      aria-label={t.mfaCode}
      className="w-36 px-3 py-2.5 rounded-xl bg-white border border-line text-base font-mono tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-ember"
    />
  );

  return (
    <div className="border-t border-line pt-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-ember" aria-hidden />
            {t.mfaTitle}
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${on ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>
              {on ? t.mfaStatusOn : t.mfaStatusOff}
            </span>
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">{t.mfaSub}</p>
        </div>
        {!on && !setup && (
          <button type="button" disabled={busy || demo} onClick={start} className="shrink-0 px-4 py-2.5 rounded-xl bg-ink text-white text-xs font-semibold disabled:opacity-50">
            {t.mfaTurnOn}
          </button>
        )}
        {on && !turningOff && (
          <button type="button" disabled={busy || demo} onClick={() => setTurningOff(true)} className="shrink-0 px-4 py-2.5 rounded-xl border border-line text-xs font-semibold hover:bg-cream disabled:opacity-50">
            {t.mfaTurnOff}
          </button>
        )}
      </div>

      {setup && (
        <form onSubmit={confirm} className="p-4 rounded-2xl bg-cream border border-line space-y-3">
          <ol className="list-decimal ps-5 text-xs text-stone-700 space-y-1">
            <li>{t.mfaStep1}</li>
            <li>{t.mfaStep2}</li>
            <li>{t.mfaStep3}</li>
          </ol>
          <div className="flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt={t.mfaQrAlt} width={168} height={168} className="bg-white rounded-xl border border-line p-2" />
            <div className="text-[11px] text-stone-600 space-y-1 min-w-0">
              <p>{t.mfaManual}</p>
              <code dir="ltr" className="block font-mono text-xs bg-white border border-line rounded-lg px-2 py-1.5 break-all select-all">
                {setup.secret}
              </code>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {codeInput}
            <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-xl bg-ember text-white text-xs font-semibold disabled:opacity-60">
              {t.mfaVerify}
            </button>
            <button type="button" onClick={() => setSetup(null)} className="px-3 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:bg-white">
              {t.acctCancel}
            </button>
          </div>
          <p className="text-[11px] text-stone-500">{t.mfaLostPhone}</p>
        </form>
      )}

      {turningOff && (
        <form onSubmit={turnOff} className="p-3 rounded-2xl bg-cream border border-line flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-stone-700 w-full">{t.mfaOffAsk}</span>
          {codeInput}
          <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-semibold disabled:opacity-60">
            {t.mfaTurnOff}
          </button>
          <button type="button" onClick={() => setTurningOff(false)} className="px-3 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:bg-white">
            {t.acctCancel}
          </button>
        </form>
      )}

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
