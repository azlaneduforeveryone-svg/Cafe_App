import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";
import { PRIVACY } from "@/lib/legal";
import { legalAlternates, legalLocale } from "@/lib/legalLocale";

type Props = { searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { lang } = await searchParams;
  const locale = await legalLocale(lang);
  const doc = PRIVACY[locale];
  return {
    title: doc.title,
    description: locale === "en" ? "How Table & Bell collects, uses and protects the information of restaurant guests, staff and owners." : doc.intro.slice(0, 155),
    alternates: legalAlternates("/privacy", locale),
  };
}

export default async function Page({ searchParams }: Props) {
  const { lang } = await searchParams;
  const locale = await legalLocale(lang);
  return <LegalDoc doc={PRIVACY[locale]} locale={locale} path="/privacy" />;
}
