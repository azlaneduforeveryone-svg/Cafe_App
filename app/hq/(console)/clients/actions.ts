"use server";

import { createClientRestaurant, newOwnerLink, type OwnerLink } from "@/lib/clients";
import { hqActor, logHq } from "@/lib/hq";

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
