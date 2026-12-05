import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { getStaff } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { headers } from "next/headers";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create your restaurant",
  description: "Set up your restaurant on Table & Bell in minutes. 15-day free trial, no card needed.",
  alternates: { canonical: "/signup" },
};


export default async function SignupPage() {
  if (await getStaff()) redirect("/dashboard");
  const locale = await hostLocale();
  const t = dict(locale);
  // Country: the visitor's country as Vercel reports it, else from the language (QA 5 Dec: B3).
  const ip = (await headers()).get("x-vercel-ip-country")?.toUpperCase();
  const country = ip === "SA" || ip === "PK" ? ip : locale === "ar" ? "SA" : "PK";
  return (
    <AuthShell t={t} locale={locale} title={t.signupTitle} sub={t.signupSub}>
      <AuthForm mode="signup" t={t} defaultCountry={country} />
    </AuthShell>
  );
}
