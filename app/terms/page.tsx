import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";
import { TERMS } from "@/lib/legal";
import { legalAlternates, legalLocale } from "@/lib/legalLocale";

type Props = { searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { lang } = await searchParams;
  const locale = await legalLocale(lang);
  const doc = TERMS[locale];
  return {
    title: doc.title,
    description: locale === "en" ? "The terms that apply when a restaurant uses Table & Bell, and when guests use a restaurant's Table & Bell pages." : doc.intro.slice(0, 155),
    alternates: legalAlternates("/terms", locale),
  };
}

export default async function Page({ searchParams }: Props) {
  const { lang } = await searchParams;
  const locale = await legalLocale(lang);
  return <LegalDoc doc={TERMS[locale]} locale={locale} path="/terms" />;
}
