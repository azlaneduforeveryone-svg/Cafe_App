import { money } from "@/lib/pricing";

export const pkr = (n: number) => money(n, "PKR");
/** Accounting style: negatives in brackets. */
export const amt = (n: number) => (n < 0 ? `(${pkr(-n)})` : pkr(n));
export const dmy = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
