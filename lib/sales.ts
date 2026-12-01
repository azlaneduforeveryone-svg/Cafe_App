import "server-only";
import { adminClient } from "./supabase/admin";
import { currencyOf } from "./menu";
import { offsetMin, type Range } from "./reports";
import type { PayMethod, Restaurant } from "./types";

/**
 * Sales and tax collected (Phase 12b), from paid bills: every dine-in, takeaway, counter and QR bill.
 * net = total - tip - tax (service charge included). Taxable value = tax / rate, before tax.
 */

export interface SalesTotals {
  bills: number;
  net: number;
  service: number;
  tax: number;
  tips: number;
  total: number;
}
export interface SalesDay extends SalesTotals {
  d: string;
  cash: number;
  other: number;
}
export interface SalesKind extends SalesTotals {
  kind: "dine_in" | "takeaway";
}
export interface SalesMethod {
  method: PayMethod;
  bills: number;
  total: number;
  tips: number;
}
export interface SalesTax {
  name: string;
  rate: number;
  /** Paid in cash (cash rate) or by any other method (card rate). */
  cash: boolean;
  amount: number;
  taxable: number;
}
export interface SalesReport {
  currency: string;
  range: Range;
  totals: SalesTotals;
  methods: SalesMethod[];
  kinds: SalesKind[];
  taxes: SalesTax[];
  days: SalesDay[];
}

const n = (v: unknown) => Number(v) || 0;
const totalsOf = (x: Record<string, unknown>): SalesTotals => ({ bills: n(x.bills), net: n(x.net), service: n(x.service), tax: n(x.tax), tips: n(x.tips), total: n(x.total) });

export async function salesReport(r: Restaurant, range: Range): Promise<SalesReport> {
  const { data, error } = await adminClient().rpc("tp_sales_report", { p_restaurant_id: r.id, p_from: range.from, p_to: range.to, p_offset_min: offsetMin(r.country) });
  if (error) throw new Error(error.message);
  const j = (data ?? {}) as Record<string, unknown>;
  const arr = (k: string) => (Array.isArray(j[k]) ? (j[k] as Record<string, unknown>[]) : []);
  return {
    currency: currencyOf(r),
    range,
    totals: totalsOf((j.totals ?? {}) as Record<string, unknown>),
    methods: arr("methods").map((m) => ({ method: m.method as PayMethod, bills: n(m.bills), total: n(m.total), tips: n(m.tips) })),
    kinds: arr("kinds").map((k) => ({ ...totalsOf(k), kind: k.kind === "takeaway" ? "takeaway" : "dine_in" })),
    taxes: arr("taxes").map((x) => ({ name: String(x.name ?? ""), rate: n(x.rate), cash: x.cash === true, amount: n(x.amount), taxable: n(x.taxable) })),
    days: arr("days").map((d) => ({ ...totalsOf(d), d: String(d.d), cash: n(d.cash), other: n(d.other) })),
  };
}

const cell = (v: string | number) => {
  const s = String(v);
  // Quote, and stop spreadsheet formulas from text such as a tax name starting with "=".
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const csv = (rows: (string | number)[][]) => "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export function salesCSV(s: SalesReport) {
  return csv([
    ["Business day", "Bills", "Net sales (excl. tax and tips)", "Service charge", "Tax", "Tips", "Total collected", "Cash", "Card and other"],
    ...s.days.map((d) => [d.d, d.bills, d.net, d.service, d.tax, d.tips, d.total, d.cash, d.other]),
    ["Total", s.totals.bills, s.totals.net, s.totals.service, s.totals.tax, s.totals.tips, s.totals.total, s.days.reduce((a, d) => a + d.cash, 0), s.days.reduce((a, d) => a + d.other, 0)],
  ]);
}

export function taxCSV(s: SalesReport) {
  return csv([
    ["Tax", "Rate %", "Paid by", "Taxable value", "Tax collected"],
    ...s.taxes.map((x) => [x.name, x.rate, x.cash ? "Cash" : "Card and other", x.taxable, x.amount]),
    ["Total", "", "", "", s.totals.tax],
  ]);
}
