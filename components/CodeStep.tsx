"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import type { Dict } from "@/lib/i18n";

/** Second login step when two-factor is on: the 6-digit code from the authenticator app. */
export function CodeStep({ t, next, onRestart }: { t: Dict; next: string; onRestart: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const code = new FormData(e.currentTarget).get("code");
    const res = await fetch("/api/auth/mfa/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    if (res?.ok) {
      router.push(next);
      router.refresh();
      return;
    }
    setBusy(false);
    if (out.error === "no_session") return onRestart();
    setError(out.error === "wrong_code" ? t.mfaWrong : out.error === "rate_limited" ? t.errRateLimit : t.errorGeneric);
  }

  async function restart() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    onRestart();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start gap-3 p-3 rounded-xl bg-cream border border-line">
        <ShieldCheck className="w-5 h-5 text-ember shrink-0 mt-0.5" aria-hidden />
        <p className="text-sm text-stone-700">{t.mfaLoginHelp}</p>
      </div>
      <label className="block">
        <span className="block text-xs font-bold text-stone-700 mb-1">{t.mfaCode}</span>
        <input
          name="code"
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          dir="ltr"
          className="w-full px-3.5 py-3 rounded-xl bg-white border border-line text-2xl font-mono tracking-[0.4em] text-center focus:outline-none focus:ring-2 focus:ring-ember"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="w-full py-3.5 rounded-xl bg-ember hover:bg-ember-dark text-white font-extrabold disabled:opacity-60">
        {t.mfaVerify}
      </button>
      <button type="button" onClick={restart} className="w-full text-xs font-semibold text-stone-500 hover:underline">
        {t.mfaUseOther}
      </button>
    </form>
  );
}
