import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { HtmlLang } from "@/components/HtmlLang";
import { currentHq } from "@/lib/hq";
import { dict } from "@/lib/i18n";

export const metadata: Metadata = { title: "HQ login", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Login for Table & Bell employees. Restaurants are pointed to the normal login. English only. */
export default async function HqLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; step?: string }> }) {
  if (await currentHq()) redirect("/hq");
  const { error, step } = await searchParams;
  const t = dict("en");
  return (
    <div dir="ltr" lang="en" className="min-h-screen flex flex-col bg-stone-900">
      <HtmlLang locale="en" dir="ltr" />
      <header className="px-4 py-3">
        <Link href="/" className="font-extrabold text-white tracking-tight">
          Table &amp; Bell <span className="text-ember">HQ</span>
        </Link>
      </header>
      <main id="main" className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold">HQ login</h1>
          <p className="text-sm text-stone-500 mt-1">For Table &amp; Bell employees only.</p>
          <p className="text-sm mt-3 mb-6 p-3 rounded-xl bg-cream border border-line">
            Restaurant or café owner, or one of their staff?{" "}
            <Link href="/login" className="font-bold text-ember hover:underline">
              Log in here instead
            </Link>
            .
          </p>
          <AuthForm
            mode="login"
            t={t}
            defaultCountry="PK"
            next="/hq"
            hideSignupLink
            initialError={error === "invalid" ? t.errInvalid : error === "rate_limited" ? t.errRateLimit : error === "link" ? t.errLink : undefined}
            initialStep={step === "code" ? "code" : undefined}
          />
        </div>
      </main>
    </div>
  );
}
