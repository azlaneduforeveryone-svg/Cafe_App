"use server";

import { revalidatePath } from "next/cache";
import { hqActor } from "@/lib/hq";
import { addAccount, createExpense, postAllPkr, postDocument, postManual, reverseJournal, setAccountActive, setLockDate } from "@/lib/accounting";
import { addTaxCode, updateTaxCode } from "@/lib/hqTax";

export type FinResult = { ok: true; text: string; href?: string } | { ok: false; error: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(str(f, k).replace(/,/g, ""));
const fin = () => hqActor({ perm: "finance" });
const refresh = () => revalidatePath("/hq/finance", "layout");

export async function postDocumentAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const kind = str(f, "kind") === "credit_note" ? "credit_note" : "invoice";
  const res = await postDocument(hq, kind, str(f, "id"), { date: str(f, "date"), fx: num(f, "fx") || 1, moneyAccountId: str(f, "account"), whtAmount: num(f, "wht") || 0, whtCodeId: str(f, "whtCode") });
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Posted.", href: `/hq/finance/journals/${res.value}` };
}

export async function postAllPkrAction(): Promise<FinResult> {
  const hq = await fin();
  const res = await postAllPkr(hq);
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: `${res.value} PKR document${res.value === 1 ? "" : "s"} posted.` };
}

export async function expenseAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const file = f.get("receipt");
  const res = await createExpense(hq, {
    date: str(f, "date"),
    vendor: str(f, "vendor"),
    description: str(f, "description"),
    accountId: str(f, "account"),
    paidFromId: str(f, "paidFrom"),
    amount: num(f, "amount"),
    currency: str(f, "currency").toUpperCase(),
    fx: num(f, "fx") || 1,
    receipt: file instanceof File ? file : null,
    taxCodeId: str(f, "taxCode") || undefined,
    whtCodeId: str(f, "whtCode") || undefined,
    whtAmount: num(f, "wht") || 0,
  });
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Expense recorded and posted." };
}

export async function journalAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const accounts = f.getAll("line_account").map(String);
  const debits = f.getAll("line_debit").map((v) => Number(String(v).replace(/,/g, "")) || 0);
  const credits = f.getAll("line_credit").map((v) => Number(String(v).replace(/,/g, "")) || 0);
  const descs = f.getAll("line_desc").map(String);
  const res = await postManual(hq, {
    date: str(f, "date"),
    memo: str(f, "memo"),
    currency: str(f, "currency").toUpperCase() || "PKR",
    fx: num(f, "fx") || 1,
    lines: accounts.map((a, i) => ({ accountId: a, debit: debits[i] ?? 0, credit: credits[i] ?? 0, description: descs[i] ?? "" })),
  });
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Journal posted.", href: `/hq/finance/journals/${res.value}` };
}

export async function reverseAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const res = await reverseJournal(hq, str(f, "id"), str(f, "date"), str(f, "reason"));
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Reversal posted.", href: `/hq/finance/journals/${res.value}` };
}

export async function addAccountAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const res = await addAccount(hq, { code: str(f, "code"), name: str(f, "name"), type: str(f, "type") });
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Account added." };
}

export async function accountActiveAction(id: string, active: boolean): Promise<FinResult> {
  const hq = await fin();
  const res = await setAccountActive(hq, id, active);
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: active ? "Account switched on." : "Account switched off." };
}

/** Only the main controller moves the lock date. */
export async function lockAction(f: FormData): Promise<FinResult> {
  const hq = await hqActor({ ownerOnly: true });
  const d = str(f, "date");
  const res = await setLockDate(hq, d || null);
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: d ? `Books locked up to ${d}.` : "Lock removed." };
}

export async function addTaxCodeAction(f: FormData): Promise<FinResult> {
  const hq = await fin();
  const res = await addTaxCode(hq, { name: str(f, "name"), kind: str(f, "kind"), rate: num(f, "rate"), country: str(f, "country"), accountId: str(f, "account"), isDefault: str(f, "isDefault") === "on" });
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Tax added." };
}

export async function updateTaxCodeAction(id: string, patch: { rate?: number; isDefault?: boolean; active?: boolean }): Promise<FinResult> {
  const hq = await fin();
  const res = await updateTaxCode(hq, id, patch);
  if (!res.ok) return res;
  refresh();
  return { ok: true, text: "Saved." };
}
