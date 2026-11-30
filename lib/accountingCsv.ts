import "server-only";
import { balanceSheet, generalLedger, listAccounts, profitAndLoss, taxSummary, trialBalance } from "./accounting";

/** The finance reports as CSV rows (PKR), for an accountant or Zoho Books. */
const csv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map((c) => (typeof c === "number" ? c.toFixed(2) : /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n");

export async function reportCsv(r: string, p: { from: string; to: string; asOf: string; account: string }): Promise<{ name: string; body: string } | null> {
  if (r === "pl") {
    const x = await profitAndLoss(p.from, p.to);
    return {
      name: `profit-and-loss_${p.from}_${p.to}.csv`,
      body: csv([["Section", "Code", "Account", "PKR"], ...x.income.map((a) => ["Income", a.code, a.name, a.amount]), ["Income", "", "Total income", x.totalIncome], ...x.expense.map((a) => ["Expenses", a.code, a.name, a.amount]), ["Expenses", "", "Total expenses", x.totalExpense], ["", "", "Profit", x.profit]]),
    };
  }
  if (r === "bs") {
    const x = await balanceSheet(p.asOf);
    return {
      name: `balance-sheet_${p.asOf}.csv`,
      body: csv([["Section", "Code", "Account", "PKR"], ...x.assets.map((a) => ["Assets", a.code, a.name, a.amount]), ["Assets", "", "Total assets", x.totalAssets], ...x.liabilities.map((a) => ["Liabilities", a.code, a.name, a.amount]), ["Liabilities", "", "Total liabilities", x.totalLiabilities], ...x.equity.map((a) => ["Equity", a.code, a.name, a.amount]), ["Equity", "", "Profit and loss to date", x.profit], ["Equity", "", "Total equity", x.totalEquity]]),
    };
  }
  if (r === "tb") {
    const x = await trialBalance(p.asOf);
    return {
      name: `trial-balance_${p.asOf}.csv`,
      body: csv([["Code", "Account", "Type", "Debit PKR", "Credit PKR"], ...x.rows.map((a) => [a.code, a.name, a.type, Math.max(a.balance, 0), Math.max(-a.balance, 0)]), ["", "Total", "", x.debit, x.credit]]),
    };
  }
  if (r === "tx") {
    const x = await taxSummary(p.from, p.to);
    return {
      name: `tax-summary_${p.from}_${p.to}.csv`,
      body: csv([["Code", "Account", "Type", "Tax codes", "Debit PKR", "Credit PKR", "Net PKR"], ...x.map((a) => [a.code, a.name, a.type, a.codes.join("; "), a.debit, a.credit, a.type === "liability" ? -a.balance : a.balance])]),
    };
  }
  if (r === "gl" && p.account) {
    const acc = (await listAccounts(true)).find((a) => a.id === p.account);
    if (!acc) return null;
    const x = await generalLedger(p.account, p.from, p.to);
    return {
      name: `ledger_${acc.code}_${p.from}_${p.to}.csv`,
      body: csv([["Date", "Journal", "Description", "Line note", "Debit PKR", "Credit PKR", "Balance PKR"], ["", "", "Opening balance", "", 0, 0, x.opening], ...x.rows.map((l) => [l.date, l.number, l.memo, l.description, l.debit, l.credit, l.balance]), ["", "", "Closing balance", "", 0, 0, x.closing]]),
    };
  }
  return null;
}
