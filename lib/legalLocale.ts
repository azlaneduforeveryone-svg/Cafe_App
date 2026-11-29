import "server-only";
import { cookies } from "next/headers";
import { isLocale } from "./i18n";
import { GUEST_COOKIE, HOST_COOKIE } from "./locale";
import type { Locale } from "./types";

/** Legal pages: ?lang= first, then the language the visitor already chose as a guest or staff member, else English. */
export async function legalLocale(lang: unknown): Promise<Locale> {
  if (isLocale(lang)) return lang;
  const jar = await cookies();
  const g = jar.get(GUEST_COOKIE)?.value;
  if (isLocale(g)) return g;
  const h = jar.get(HOST_COOKIE)?.value;
  return isLocale(h) ? h : "en";
}

/** Canonical address per language, plus hreflang alternates for search engines. */
export function legalAlternates(path: string, locale: Locale) {
  const url = (l: Locale) => (l === "en" ? path : `${path}?lang=${l}`);
  return { canonical: url(locale), languages: { en: url("en"), ar: url("ar"), ur: url("ur"), "x-default": url("en") } };
}
