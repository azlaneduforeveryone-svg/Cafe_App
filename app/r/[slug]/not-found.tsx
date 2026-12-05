import Link from "next/link";
import { SearchX } from "lucide-react";
import { LangSwitch } from "@/components/LangSwitch";
import { LocaleRoot } from "@/components/LocaleRoot";
import { dict } from "@/lib/i18n";
import { GUEST_COOKIE, guestLocale } from "@/lib/locale";

/**
 * A guest link that doesn't work (old QR code, closed ticket): point them to the host.
 * Shown in the guest's own language (their choice, else their phone's), with a language switch
 * and a way back (QA 5 Dec: B6).
 */
export default async function GuestNotFound() {
  // No restaurant is known here; "PK" only decides the last fallback, which is English.
  const locale = await guestLocale("PK");
  const t = dict(locale);
  return (
    <LocaleRoot locale={locale}>
      <div className="flex justify-end p-3">
        <LangSwitch current={locale} cookie={GUEST_COOKIE} tone="light" />
      </div>
      <main id="main" className="flex-1 flex flex-col items-center justify-center text-center gap-3 p-8">
        <SearchX className="w-10 h-10 text-ember" aria-hidden />
        <h1 className="display text-2xl font-bold">{t.notFoundTitle}</h1>
        <p className="text-sm text-stone-600">{t.notFoundBody}</p>
        <Link href="/" className="mt-2 px-4 py-2.5 rounded-xl bg-ink text-white text-sm font-bold">
          {t.notFoundHome}
        </Link>
      </main>
    </LocaleRoot>
  );
}
