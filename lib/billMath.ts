/**
 * Service charge and taxes on a restaurant bill (Phase 11a). Pure and shared: the guest's
 * phone uses it for the live preview. The amounts saved on a bill always come from the SQL
 * function tp_bill_charges (migration 0028), which follows exactly these rules.
 *
 *   Prices exclusive:  service = food x s%;  each tax = (food [+ service]) x rate;  all added on top.
 *   Prices inclusive:  net food = food / (1 + sum of rates);  tax inside the price = net x rate
 *                      (shown, not added);  service = net x s%;  tax on service is added.
 *   Cash uses each tax's cash rate; every other method uses its card/digital rate.
 *   The tip is on the food amount and is never taxed.
 */

export interface BillTax {
  name: string;
  /** Percent when the guest pays cash. */
  cash: number;
  /** Percent for card and digital payments. */
  card: number;
  /** Also charged on the service charge. */
  onService: boolean;
}

export interface BillTaxConfig {
  inclusive: boolean;
  servicePct: number;
  taxes: BillTax[];
  /** NTN / STRN / VAT number printed on receipts. */
  taxRegNo?: string;
}

export interface TaxLine {
  name: string;
  rate: number;
  amount: number;
  included: boolean;
  /** Value the tax was charged on, before tax. Missing on bills paid before Phase 12b's fix. */
  base?: number;
}

export interface BillCharges {
  servicePct: number;
  serviceAmount: number;
  taxLines: TaxLine[];
  taxTotal: number;
  inclusive: boolean;
  /** What goes on top of the food amount (service + taxes not already inside the prices). */
  added: number;
}

export const NO_TAX: BillTaxConfig = { inclusive: false, servicePct: 0, taxes: [] };

// Same rounding as SQL round(x, 2) for positive amounts.
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function billCharges(cfg: BillTaxConfig, subtotal: number, method: string): BillCharges {
  const cash = method === "cash";
  const rateOf = (t: BillTax) => (cash ? t.cash : t.card) || 0;
  const net = cfg.inclusive ? subtotal / (1 + cfg.taxes.reduce((s, t) => s + rateOf(t), 0) / 100) : subtotal;
  const serviceAmount = r2((net * (cfg.servicePct || 0)) / 100);
  let added = serviceAmount;
  let taxTotal = 0;
  const taxLines: TaxLine[] = [];
  for (const t of cfg.taxes) {
    const rate = rateOf(t);
    if (rate <= 0) continue;
    const food = r2((net * rate) / 100);
    const svc = t.onService ? r2((serviceAmount * rate) / 100) : 0;
    taxLines.push({ name: t.name, rate, amount: r2(food + svc), included: cfg.inclusive, base: r2(r2(net) + (t.onService ? serviceAmount : 0)) });
    taxTotal = r2(taxTotal + food + svc);
    added = r2(added + (cfg.inclusive ? svc : food + svc));
  }
  return { servicePct: cfg.servicePct || 0, serviceAmount, taxLines, taxTotal, inclusive: cfg.inclusive, added };
}

/** Reads tax lines saved on a bill. */
export const toTaxLines = (raw: unknown): TaxLine[] =>
  (Array.isArray(raw) ? raw : []).map((l: Record<string, unknown>) => ({
    name: String(l.name ?? ""),
    rate: Number(l.rate ?? 0),
    amount: Number(l.amount ?? 0),
    included: l.included === true,
    ...(l.base !== undefined ? { base: Number(l.base) } : {}),
  }));
