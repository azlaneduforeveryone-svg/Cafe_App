import "server-only";
import { adminClient } from "./supabase/admin";
import { logHq, type HqContext } from "./hq";

/**
 * Table & Bell's own taxes (HQ, Phase 11b). Each tax code has a rate and the account it posts to.
 * Sales tax codes: one default per country is charged on new invoices for that country (the price
 * includes it). Withholding codes: tax a client deducts from us, or we deduct from a supplier.
 */

export type TaxKind = "sales" | "withholding";
export type TaxCode = { id: string; name: string; kind: TaxKind; rate: number; country: "PK" | "SA" | null; accountId: string; account: string; isDefault: boolean; active: boolean };
type Result = { ok: true } | { ok: false; error: string };

export async function listTaxCodes(includeInactive = false): Promise<TaxCode[]> {
  let q = adminClient().from("hq_tax_codes").select("id, name, kind, rate, country, account_id, is_default, active, account:acc_accounts(code, name)").order("kind").order("name");
  if (!includeInactive) q = q.eq("active", true);
  const { data } = await q;
  type R = { id: string; name: string; kind: TaxKind; rate: number; country: "PK" | "SA" | null; account_id: string; is_default: boolean; active: boolean; account: { code: string; name: string } | null };
  return ((data ?? []) as unknown as R[]).map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    rate: Number(r.rate),
    country: r.country,
    accountId: r.account_id,
    account: r.account ? `${r.account.code} ${r.account.name}` : "",
    isDefault: r.is_default,
    active: r.active,
  }));
}

export async function addTaxCode(ctx: HqContext, i: { name: string; kind: string; rate: number; country: string; accountId: string; isDefault: boolean }): Promise<Result> {
  const name = i.name.trim().slice(0, 60);
  const country = i.country === "PK" || i.country === "SA" ? i.country : null;
  if (name.length < 2 || !["sales", "withholding"].includes(i.kind) || !(i.rate >= 0 && i.rate < 100) || !i.accountId) return { ok: false, error: "fields" };
  const isDefault = i.kind === "sales" && i.isDefault && !!country;
  const db = adminClient();
  if (isDefault) await db.from("hq_tax_codes").update({ is_default: false }).eq("country", country).eq("kind", "sales");
  const { error } = await db.from("hq_tax_codes").insert({ name, kind: i.kind, rate: Math.round(i.rate * 1000) / 1000, country, account_id: i.accountId, is_default: isDefault });
  if (error) return { ok: false, error: "server_error" };
  await logHq(ctx, "tax_code_added", { type: "tax_code", id: name, label: name }, { kind: i.kind, rate: i.rate, country, default: isDefault });
  return { ok: true };
}

/** Rate changes apply to new invoices and postings only; issued invoices keep the rate printed on them. */
export async function updateTaxCode(ctx: HqContext, id: string, p: { rate?: number; isDefault?: boolean; active?: boolean }): Promise<Result> {
  const db = adminClient();
  const { data: before } = await db.from("hq_tax_codes").select("name, kind, rate, country, is_default, active").eq("id", id).maybeSingle();
  if (!before) return { ok: false, error: "not_found" };
  const patch: Record<string, unknown> = {};
  if (p.rate !== undefined) {
    if (!(p.rate >= 0 && p.rate < 100)) return { ok: false, error: "fields" };
    patch.rate = Math.round(p.rate * 1000) / 1000;
  }
  if (p.active !== undefined) {
    patch.active = p.active;
    if (!p.active) patch.is_default = false;
  }
  if (p.isDefault !== undefined) {
    if (p.isDefault && (before.kind !== "sales" || !before.country)) return { ok: false, error: "default_needs_country" };
    if (p.isDefault) await db.from("hq_tax_codes").update({ is_default: false }).eq("country", before.country as string).eq("kind", "sales");
    patch.is_default = p.isDefault;
  }
  const { error } = await db.from("hq_tax_codes").update(patch).eq("id", id);
  if (error) return { ok: false, error: "server_error" };
  await logHq(ctx, "tax_code_updated", { type: "tax_code", id, label: before.name as string }, { before: { rate: before.rate, default: before.is_default, active: before.active }, after: patch });
  return { ok: true };
}

/** The tax for a new Table & Bell invoice: the country's default sales tax code, else none. */
export async function invoiceTaxFor(country: string | null | undefined): Promise<{ rate: number; label: string; codeId: string | null }> {
  if (country !== "PK" && country !== "SA") return { rate: 0, label: "", codeId: null };
  const { data } = await adminClient().from("hq_tax_codes").select("id, name, rate").eq("country", country).eq("kind", "sales").eq("is_default", true).eq("active", true).maybeSingle();
  return data ? { rate: Number(data.rate), label: data.name as string, codeId: data.id as string } : { rate: 0, label: "", codeId: null };
}

export async function taxAccountFor(codeId: string | null | undefined): Promise<string | null> {
  if (!codeId) return null;
  const { data } = await adminClient().from("hq_tax_codes").select("account_id").eq("id", codeId).maybeSingle();
  return (data?.account_id as string) ?? null;
}
