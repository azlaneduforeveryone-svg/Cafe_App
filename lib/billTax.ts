import "server-only";
import { adminClient } from "./supabase/admin";
import { broadcastChange } from "./realtime";
import type { BillTax, BillTaxConfig } from "./billMath";
import type { Restaurant } from "./types";

/** Reads the bill tax settings from a restaurant row, ignoring anything malformed. */
export function readBillTax(row: { tax_inclusive?: boolean | null; service_charge_pct?: number | string | null; bill_taxes?: unknown; tax_reg_no?: string | null }): BillTaxConfig {
  const pct = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 50 ? Math.round(n * 100) / 100 : 0;
  };
  const taxes: BillTax[] = (Array.isArray(row.bill_taxes) ? row.bill_taxes : [])
    .slice(0, 4)
    .map((t: Record<string, unknown>) => ({ name: String(t.name ?? "").slice(0, 30), cash: pct(t.cash), card: pct(t.card), onService: t.onService === true }))
    .filter((t) => t.name);
  const sp = Number(row.service_charge_pct ?? 0);
  return { inclusive: row.tax_inclusive === true, servicePct: Number.isFinite(sp) && sp >= 0 && sp <= 30 ? sp : 0, taxes, taxRegNo: String(row.tax_reg_no ?? "").slice(0, 40) };
}

type Result = { ok: true } | { ok: false; error: string; status: number };

/** Owner or manager saves the bill's tax and service charge settings. */
export async function saveBillTax(r: Restaurant, b: Record<string, unknown>): Promise<Result> {
  const rate = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 50 ? Math.round(n * 100) / 100 : null;
  };
  const service = rate(b.servicePct);
  if (service === null || service > 30) return { ok: false, error: "bad_service", status: 400 };
  const raw = Array.isArray(b.taxes) ? b.taxes : [];
  if (raw.length > 4) return { ok: false, error: "too_many_taxes", status: 400 };
  const taxes: BillTax[] = [];
  for (const t of raw as Record<string, unknown>[]) {
    const name = typeof t.name === "string" ? t.name.replace(/\s+/g, " ").trim().slice(0, 30) : "";
    const cash = rate(t.cash);
    const card = rate(t.card);
    if (!name || cash === null || card === null) return { ok: false, error: "bad_tax", status: 400 };
    taxes.push({ name, cash, card, onService: t.onService === true });
  }
  const { error } = await adminClient()
    .from("restaurants")
    .update({
      tax_inclusive: b.inclusive === true,
      service_charge_pct: service,
      bill_taxes: taxes,
      tax_reg_no: typeof b.taxRegNo === "string" ? b.taxRegNo.replace(/[^\p{L}\p{N} ./-]/gu, "").trim().slice(0, 40) : "",
    })
    .eq("id", r.id);
  if (error) return { ok: false, error: "server_error", status: 500 };
  await broadcastChange(r.id);
  return { ok: true };
}
