"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dict } from "@/lib/i18n";

interface Checked {
  rows: number;
  creates: number;
  updates: number;
  newCategories: string[];
  errors: { line: number; field: string; code: string }[];
  errorCount: number;
}

/** Settings: download the menu as Excel/CSV, or upload a filled sheet (checked first, then saved). */
export function MenuImportCard({ t, demo }: { t: Dict; demo: boolean }) {
  const d = t as unknown as Record<string, string>;
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(apply: boolean) {
    if (!file || busy) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    if (apply) fd.append("apply", "1");
    const res = await fetch("/api/host/menu/import", { method: "POST", body: fd }).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : { error: "network" };
    setBusy(false);
    if (!res?.ok) {
      setChecked(null);
      return setMsg({ ok: false, text: d[`miErr_${String(out.error)}`] ?? t.errorGeneric });
    }
    if (apply) {
      setChecked(null);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setMsg({ ok: true, text: fmt(t.miDone, { c: Number(out.created ?? 0), u: Number(out.updated ?? 0), k: Number(out.categories ?? 0) }) });
    } else setChecked(out as unknown as Checked);
  }

  const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-white text-xs font-semibold hover:bg-stone-50";
  return (
    <section className="p-5 rounded-2xl bg-white border border-line space-y-4">
      <div>
        <h2 className="font-semibold flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-ember" aria-hidden />
          {t.miTitle}
        </h2>
        <p className="text-xs text-stone-600 mt-1">{t.miSub}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <a href={`/api/host/menu/export?format=xlsx`} download className={btn}>
          <Download className="w-3.5 h-3.5" aria-hidden /> {t.miExportXlsx}
        </a>
        <a href={`/api/host/menu/export?format=csv`} download className={btn}>
          <Download className="w-3.5 h-3.5" aria-hidden /> {t.miExportCsv}
        </a>
        <a href={`/api/host/menu/export?format=template`} download className={btn}>
          <Download className="w-3.5 h-3.5" aria-hidden /> {t.miTemplate}
        </a>
      </div>

      {demo ? (
        <p className="text-xs text-stone-500">{t.miDemo}</p>
      ) : (
        <div className="space-y-3 border-t border-line pt-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-500">{t.miUpload}</span>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setChecked(null);
                setMsg(null);
              }}
              className="block text-sm file:me-3 file:px-3 file:py-2 file:rounded-xl file:border-0 file:bg-ink file:text-white file:text-xs file:font-semibold"
            />
          </label>
          <p className="text-[11px] text-stone-500">{t.miRules}</p>
          <button type="button" disabled={!file || busy} onClick={() => send(false)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold disabled:opacity-50">
            <Upload className="w-4 h-4" aria-hidden /> {t.miCheck}
          </button>

          {checked && (
            <div className="rounded-xl border border-line p-3 space-y-2 text-sm">
              <p className="font-semibold">{fmt(t.miSummary, { n: checked.rows, c: checked.creates, u: checked.updates, k: checked.newCategories.length })}</p>
              {checked.newCategories.length > 0 && <p className="text-xs text-stone-600">{fmt(t.miNewCats, { list: checked.newCategories.join(", ") })}</p>}
              {checked.errorCount > 0 ? (
                <>
                  <p role="alert" className="text-sm font-semibold text-red-700">
                    {fmt(t.miHasErrors, { n: checked.errorCount })}
                  </p>
                  <ul className="text-xs space-y-0.5 max-h-56 overflow-y-auto">
                    {checked.errors.map((e, i) => (
                      <li key={i}>
                        {e.line > 0 ? fmt(t.miRow, { n: e.line }) : t.miWholeFile} · <code>{e.field}</code>: {d[`miCode_${e.code}`] ?? e.code}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => send(true)} className="px-4 py-2 rounded-xl bg-ember text-white text-sm font-semibold disabled:opacity-50">
                  {t.miApply}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
