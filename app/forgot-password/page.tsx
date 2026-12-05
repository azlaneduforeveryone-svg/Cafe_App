import { AuthShell } from "@/components/AuthShell";
import { ForgotForm } from "@/components/PasswordForms";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false, follow: false } };

export default async function ForgotPasswordPage() {
  const locale = await hostLocale();
  const t = dict(locale);
  return (
    <AuthShell t={t} locale={locale} title={t.forgotTitle} sub={t.forgotSub}>
      <ForgotForm t={t} />
      {/* Reset emails need an email login (QA report BUG-07). */}
      <p className="mt-4 text-xs text-stone-500">{t.forgotMobileNote}</p>
    </AuthShell>
  );
}
