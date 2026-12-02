"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Contrast } from "lucide-react";

/**
 * Switches this person's dashboard look between Warm and Mono (Phase 14a).
 * Staff: saved on their staff row through /api/host/theme, so it follows them to any device.
 * HQ: saved in a cookie on this browser (mode="cookie").
 */
export function ThemeToggle({
  current,
  label,
  mode = "staff",
}: {
  current: "warm" | "mono";
  /** e.g. "Look: Warm. Switch to Mono" */
  label: string;
  mode?: "staff" | "cookie";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const next = current === "mono" ? "warm" : "mono";

  async function flip() {
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "cookie") {
        document.cookie = `tb_hq_theme=${next}; path=/hq; max-age=31536000; samesite=lax; secure`;
      } else {
        const res = await fetch("/api/host/theme", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ theme: next }),
        });
        if (!res.ok) return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={flip}
      disabled={busy}
      aria-label={label}
      title={label}
      aria-pressed={current === "mono"}
      className="flex items-center justify-center w-8 h-8 rounded-lg border border-stone-700 bg-ink-2 text-stone-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:opacity-60"
    >
      <Contrast className="w-4 h-4" aria-hidden />
    </button>
  );
}
