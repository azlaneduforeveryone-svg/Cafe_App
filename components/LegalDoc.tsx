import Link from "next/link";
import { Brand } from "./Brand";
import { LocaleRoot } from "./LocaleRoot";
import { LEGAL_UI, UPDATED, type LegalText } from "@/lib/legal";
import { LOCALES, LOCALE_LABELS, dict } from "@/lib/i18n";
import { CompanyInfo } from "./CompanyInfo";
import type { Locale } from "@/lib/types";

/**
 * Privacy Policy and Terms in English, Arabic or Urdu. The language links are plain
 * addresses (?lang=ar), so each version can be shared and found by search engines.
 */
export function LegalDoc({ doc, locale, path }: { doc: LegalText; locale: Locale; path: "/privacy" | "/terms" }) {
  const ui = LEGAL_UI[locale];
  // Always name the language, so a guest's saved language cookie can't override the choice (Phase 9c retest).
  const href = (l: Locale) => `${path}?lang=${l}`;
  const q = `?lang=${locale}`;
  return (
    <LocaleRoot locale={locale} className="bg-cream">
      <header className="bg-ink">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Brand is already a link to "/": wrapping it in another <a> broke hydration (QA retest 5 Dec: R2). */}
          <Brand name="Table & Bell" />
          <nav dir="ltr" aria-label={ui.language} className="flex items-center p-0.5 rounded-lg border bg-ink-2 border-stone-700 text-xs font-bold">
            {LOCALES.map((l) => (
              <Link
                key={l}
                href={href(l)}
                hrefLang={l}
                aria-current={l === locale ? "page" : undefined}
                className={`px-2.5 py-1 rounded-md ${l === locale ? "bg-cream text-ink shadow-sm" : "text-stone-400 hover:text-white"}`}
              >
                {LOCALE_LABELS[l]}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <h1 className="display text-3xl font-bold">{doc.title}</h1>
        <p className="text-sm text-stone-500 mt-1">
          {ui.lastUpdated}: {UPDATED[locale]}
        </p>
        {ui.translated && (
          <p className="mt-4 p-3 rounded-xl bg-white border border-line text-sm text-stone-700">
            {ui.translated}{" "}
            <Link href={href("en")} hrefLang="en" className="font-bold underline">
              {ui.readEnglish}
            </Link>
          </p>
        )}
        <p className="mt-6 text-[15px] leading-8 text-stone-800">{doc.intro}</p>
        {doc.sections.map((s, i) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-lg font-extrabold">
              {i + 1}. {s.h}
            </h2>
            {s.list && (
              <ul className="mt-3 list-disc ps-6 space-y-1.5 text-[15px] leading-8 text-stone-800">
                {s.list.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {s.p?.map((t) => (
              <p key={t} className="mt-3 text-[15px] leading-8 text-stone-800">
                {t}
              </p>
            ))}
          </section>
        ))}
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-stone-500 space-y-3">
        <div className="flex items-center justify-center gap-3">
        <Link href={`/privacy${q}`} className="hover:underline">
          {ui.privacy}
        </Link>
        <span aria-hidden>·</span>
        <Link href={`/terms${q}`} className="hover:underline">
          {ui.terms}
        </Link>
        <span aria-hidden>·</span>
        <Link href="/" className="hover:underline">
          {ui.home}
        </Link>
        </div>
        <CompanyInfo t={dict(locale)} className="max-w-3xl mx-auto px-4" />
      </footer>
    </LocaleRoot>
  );
}
