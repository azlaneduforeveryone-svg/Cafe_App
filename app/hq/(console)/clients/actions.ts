"use server";

import { createClientRestaurant, newOwnerLink, type OwnerLink } from "@/lib/clients";
import { revalidatePath } from "next/cache";
import { hqActor, logHq } from "@/lib/hq";
import { extendTrial, removeTwoFactor, sendResetEmail, setComp, setSuspended, signOutStaff } from "@/lib/hqClients";

export type ClientActionResult = { ok: true; value: OwnerLink } | { ok: false; error: string };

async function requireAdmin() {
  const hq = await hqActor({ perm: "clients" });
  return { hq, actor: { staff: { userId: hq.userId } } };
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function createClientAction(f: FormData): Promise<ClientActionResult> {
  const { hq, actor } = await requireAdmin();
  const logo = f.get("logo");
  const res = await createClientRestaurant(
    actor,
    {
      name: str(f, "name"),
      nameAr: str(f, "nameAr"),
      nameUr: str(f, "nameUr"),
      country: str(f, "country"),
      ownerName: str(f, "ownerName"),
      ownerContact: str(f, "ownerContact"),
      legalName: str(f, "legalName"),
      crNumber: str(f, "crNumber"),
      vatNumber: str(f, "vatNumber"),
      businessPhone: str(f, "businessPhone"),
      address: str(f, "address"),
      city: str(f, "city"),
    },
    logo instanceof File ? logo : null,
  );
  await logHq(hq, res.ok ? "client_created" : "client_create_failed", res.ok ? { type: "restaurant", id: res.value.slug, label: res.value.name } : undefined, res.ok ? { owner: res.value.contact } : { error: res.error, name: str(f, "name") });
  return res;
}

export async function newOwnerLinkAction(restaurantId: string): Promise<ClientActionResult> {
  const { hq, actor } = await requireAdmin();
  const res = await newOwnerLink(actor, restaurantId);
  await logHq(hq, "owner_link_reissued", { type: "restaurant", id: restaurantId, label: res.ok ? res.value.name : undefined }, { ok: res.ok });
  return res;
}

// ---------------------------------------------------------------------------
// Phase 10b: one client's subscription and account help
// ---------------------------------------------------------------------------

export type HelpResult = { ok: true; text: string } | { ok: false; error: string };
const done = (id: string, text: string): HelpResult => {
  revalidatePath(`/hq/clients/${id}`);
  return { ok: true, text };
};

export async function extendTrialAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "subscriptions" });
  const id = str(f, "id");
  const days = Number(str(f, "days"));
  const res = await extendTrial(hq, id, days);
  return res.ok ? done(id, `Trial extended by ${days} days.`) : res;
}

export async function setCompAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "subscriptions" });
  const id = str(f, "id");
  const on = str(f, "on") === "1";
  const res = await setComp(hq, id, on, str(f, "reason"));
  return res.ok ? done(id, on ? "Free Pro is on." : "Free Pro removed.") : res;
}

export async function setSuspendedAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "subscriptions" });
  const id = str(f, "id");
  const on = str(f, "on") === "1";
  const res = await setSuspended(hq, id, on, str(f, "reason"));
  return res.ok ? done(id, on ? "Restaurant suspended." : "Restaurant restored.") : res;
}

export async function resetEmailAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "account_help" });
  const id = str(f, "id");
  const res = await sendResetEmail(hq, id, str(f, "userId"));
  return res.ok ? done(id, "Reset email sent to their own address.") : res;
}

export async function signOutAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "account_help" });
  const id = str(f, "id");
  const res = await signOutStaff(hq, id, str(f, "userId"), str(f, "reason"));
  return res.ok ? done(id, `Signed out everywhere (${res.value} session${res.value === 1 ? "" : "s"}).`) : res;
}

export async function removeTwoFactorAction(f: FormData): Promise<HelpResult> {
  const hq = await hqActor({ perm: "account_help" });
  const id = str(f, "id");
  const res = await removeTwoFactor(hq, id, str(f, "userId"), str(f, "reason"));
  return res.ok ? done(id, "Two-factor removed and signed out everywhere. Next login is password only.") : res;
}
