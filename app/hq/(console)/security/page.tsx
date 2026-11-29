import { AccountCard } from "@/components/host/AccountCard";
import { requireHq } from "@/lib/hq";
import { dict } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** HQ: own password, sign out everywhere, and two-factor login (required for HQ). */
export default async function HqSecurityPage() {
  const hq = await requireHq({ allowNoMfa: true });
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Security</h1>
      {!hq.mfa && (
        <p role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 font-semibold">
          Two-factor login is required for HQ. Turn it on below. Other devices are then signed out, and HQ opens for you.
        </p>
      )}
      <AccountCard t={dict("en")} demo={false} mfaOn={hq.mfa} />
    </div>
  );
}
