"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { Printer } from "lucide-react";

/**
 * Counts the print on the server, shows "COPY" when it is not the first print, then opens the print dialog.
 * The stamp sits in the receipt itself (#receipt-copy-stamp), so it prints with it.
 */
export function ReceiptPrint({ billId, initialPrints, label }: { billId: string; initialPrints: number; label: string }) {
  const [prints, setPrints] = useState(initialPrints);
  const [busy, setBusy] = useState(false);

  async function go() {
    if (busy) return;
    setBusy(true);
    const res = await fetch(`/api/host/receipts/${billId}`, { method: "POST" }).catch(() => null);
    const out = res?.ok ? ((await res.json().catch(() => ({}))) as { prints?: number }) : {};
    // Render the stamp before the print dialog freezes the page.
    flushSync(() => setPrints(out.prints ?? prints + 1));
    setBusy(false);
    window.print();
  }

  return (
    <>
      <button type="button" onClick={go} disabled={busy} className="no-print inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ink text-white text-sm font-bold disabled:opacity-60">
        <Printer className="w-4 h-4" aria-hidden />
        {label}
      </button>
      {prints > 1 && (
        <style>{`#receipt-copy-stamp{display:block!important}`}</style>
      )}
    </>
  );
}
