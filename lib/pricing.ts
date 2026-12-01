import type { Country } from "./types";

/**
 * Placeholder prices. Change them here; every page reads from this file.
 * methods: only the ways a restaurant can really pay for Pro today (shown on /pricing).
 */
export const PRICING: Record<
  Country,
  { currency: string; pro: number; bundles: { credits: number; price: number }[]; methods: string[] }
> = {
  SA: {
    currency: "SAR",
    pro: 79,
    bundles: [
      { credits: 500, price: 49 },
      { credits: 1500, price: 129 },
    ],
    // No online gateway in Saudi Arabia yet: Pro is invoiced and paid by bank transfer.
    methods: [],
  },
  PK: {
    currency: "PKR",
    pro: 6000,
    bundles: [
      { credits: 500, price: 2500 },
      { credits: 1500, price: 6500 },
    ],
    // Only what checkout really offers today (Safepay card). Add wallets here when they go live.
    methods: ["Visa / Mastercard"],
  },
};

/**
 * Table & Bell's own subscription (Phase 13a). The company is in Pakistan and every subscription is
 * charged in PKR into its Pakistani bank, whatever the restaurant's country. Other currencies are
 * shown only as an approximate guide. PRICING[country].currency above stays the restaurant's own
 * currency for menus and bills.
 */
export const PLAN = {
  currency: "PKR",
  pro: 6000,
  bundles: [
    { credits: 500, price: 2500 },
    { credits: 1500, price: 6500 },
  ],
  methods: ["Visa / Mastercard", "Bank transfer"],
};

/** Approximate rates for display only (PKR per unit). Override with FX_PKR_PER_SAR / FX_PKR_PER_USD. */
function rate(name: string, fallback: number) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
export function approxFromPKR(pkr: number): { SAR: number; USD: number } {
  return { SAR: Math.round(pkr / rate("FX_PKR_PER_SAR", 74.3)), USD: Math.round(pkr / rate("FX_PKR_PER_USD", 278.6)) };
}
/** "≈ SAR 81 · ≈ USD 22" */
export const approxText = (pkr: number) => {
  const a = approxFromPKR(pkr);
  return `≈ SAR ${a.SAR.toLocaleString("en-US")} · ≈ USD ${a.USD.toLocaleString("en-US")}`;
};

export function money(amount: number, currency: string) {
  // Whole amounts stay short (SAR 68); fractions always show two places (SAR 74.80, not 74.8).
  const frac = Math.round(amount * 100) % 100 !== 0;
  return `${currency} ${amount.toLocaleString("en-US", { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 })}`;
}
