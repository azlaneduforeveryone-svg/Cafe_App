"use server";

import { revalidatePath } from "next/cache";
import { hqActor } from "@/lib/hq";
import { cancelRequest, createRequest, emailCreditNote, emailInvoice, emailRequest, issueCreditNote, markRequestPaid } from "@/lib/hqInvoices";

export type DocResult = { ok: true; text: string; href?: string } | { ok: false; error: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const actor = () => hqActor({ perm: "invoices" });

export async function emailDocAction(f: FormData): Promise<DocResult> {
  const hq = await actor();
  const kind = str(f, "kind");
  const id = str(f, "id");
  const to = str(f, "to");
  const res = kind === "invoice" ? await emailInvoice(hq, id, to) : kind === "request" ? await emailRequest(hq, id, to) : kind === "credit" ? await emailCreditNote(hq, id, to) : { ok: false as const, error: "fields" };
  return res.ok ? { ok: true, text: "Email sent." } : res;
}

export async function creditNoteAction(f: FormData): Promise<DocResult> {
  const hq = await actor();
  const id = str(f, "invoiceId");
  const res = await issueCreditNote(hq, id, Number(str(f, "amount")), str(f, "reason"), str(f, "endPro") === "on");
  if (!res.ok) return res;
  revalidatePath(`/hq/invoices/${id}`);
  return { ok: true, text: `Credit note ${res.value.number} issued.`, href: `/hq/credit-notes/${res.value.id}` };
}

export async function createRequestAction(f: FormData): Promise<DocResult> {
  const hq = await actor();
  const res = await createRequest(hq, {
    restaurantId: str(f, "restaurantId"),
    months: Number(str(f, "months")),
    amount: Number(str(f, "amount")),
    currency: str(f, "currency").toUpperCase(),
    dueDays: Number(str(f, "dueDays")),
    note: str(f, "note"),
  });
  if (!res.ok) return res;
  revalidatePath("/hq/invoices");
  return { ok: true, text: `Payment request ${res.value.number} created.`, href: `/hq/requests/${res.value.id}` };
}

export async function requestPaidAction(f: FormData): Promise<DocResult> {
  const hq = await actor();
  const id = str(f, "id");
  const res = await markRequestPaid(hq, id, str(f, "method"));
  if (!res.ok) return res;
  revalidatePath(`/hq/requests/${id}`);
  return { ok: true, text: `Marked paid. Invoice ${res.value.number} issued and Pro extended.`, href: `/hq/invoices/${res.value.id}` };
}

export async function cancelRequestAction(f: FormData): Promise<DocResult> {
  const hq = await actor();
  const id = str(f, "id");
  const res = await cancelRequest(hq, id, str(f, "reason"));
  if (!res.ok) return res;
  revalidatePath(`/hq/requests/${id}`);
  return { ok: true, text: "Payment request cancelled." };
}
