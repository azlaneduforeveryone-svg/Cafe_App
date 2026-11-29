"use server";

import { revalidatePath } from "next/cache";
import { hqActor } from "@/lib/hq";
import { addMember, newSetupLink, setMemberActive, updateMember, type SetupLink } from "@/lib/hqTeam";

export type TeamResult = { ok: true; link?: SetupLink } | { ok: false; error: string };

const owner = () => hqActor({ ownerOnly: true });
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function addMemberAction(f: FormData): Promise<TeamResult> {
  const hq = await owner();
  const res = await addMember(hq, { email: str(f, "email"), name: str(f, "name"), perms: f.getAll("perms") });
  revalidatePath("/hq/team");
  return res.ok ? { ok: true, link: res.value } : res;
}

export async function updateMemberAction(f: FormData): Promise<TeamResult> {
  const hq = await owner();
  const res = await updateMember(hq, str(f, "userId"), { name: str(f, "name"), perms: f.getAll("perms") });
  revalidatePath("/hq/team");
  return res.ok ? { ok: true } : res;
}

export async function setActiveAction(userId: string, active: boolean): Promise<TeamResult> {
  const hq = await owner();
  const res = await setMemberActive(hq, userId, active);
  revalidatePath("/hq/team");
  return res.ok ? { ok: true } : res;
}

export async function setupLinkAction(userId: string): Promise<TeamResult> {
  const hq = await owner();
  const res = await newSetupLink(hq, userId);
  return res.ok ? { ok: true, link: res.value } : res;
}
