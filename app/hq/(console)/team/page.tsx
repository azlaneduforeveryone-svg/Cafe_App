import { TeamAdmin } from "@/components/hq/TeamAdmin";
import { HQ_PERMS, HQ_PERM_INFO, hqOwnerEmail, requireHq } from "@/lib/hq";
import { listTeam } from "@/lib/hqTeam";

export const dynamic = "force-dynamic";

/** HQ team (owner only). */
export default async function HqTeamPage() {
  await requireHq({ ownerOnly: true });
  const team = await listTeam();
  const perms = HQ_PERMS.map((p) => ({ key: p, ...HQ_PERM_INFO[p] }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Team</h1>
        <p className="text-stone-600 mt-1">
          You ({hqOwnerEmail()}) are the main controller: every permission, plus Team and Audit log. Employees get only the boxes you tick, and must turn on two-factor login before HQ opens for them.
        </p>
      </div>
      <TeamAdmin team={team} perms={perms} />
    </div>
  );
}
