import "server-only";
import ExcelJS from "exceljs";
import { adminClient } from "./supabase/admin";
import { broadcastChange } from "./realtime";
import { getMenu } from "./menu";
import { cleanText } from "./text";
import { ALLERGENS, SPICE_LEVELS, type Portion, type Restaurant } from "./types";

/**
 * Menu import and export (Phase 13b): the whole menu as an Excel or CSV file.
 * Import checks every row and reports problems by row number before anything is saved; the save
 * itself is one transaction (tp_menu_import). Nothing is deleted. A dish is matched by its item_id
 * (from an export), else by category + English name; anything unmatched is added as a new dish.
 */

export const COLUMNS = [
  "item_id",
  "category_en",
  "category_ar",
  "category_ur",
  "name_en",
  "name_ar",
  "name_ur",
  "description_en",
  "description_ar",
  "description_ur",
  "price",
  "compare_at_price",
  "deal",
  "portions",
  "spice_levels",
  "allergens",
  "available",
] as const;
type Col = (typeof COLUMNS)[number];
type Row = Record<Col, string>;

const MAX_ROWS = 300;
const MAX_CATEGORIES = 30;
export const MAX_FILE_BYTES = 1_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

const portionsText = (ps: Portion[]) => ps.map((p) => `${[p.en, p.ar, p.ur].join("|")}=${p.price}`).join("; ");

export async function exportRows(r: Restaurant): Promise<Row[]> {
  const menu = await getMenu(r, { includeHidden: true });
  const cats = new Map(menu.categories.map((c) => [c.id, c]));
  const order = new Map(menu.categories.map((c, i) => [c.id, i]));
  return [...menu.items]
    .sort((a, b) => (order.get(a.categoryId ?? "") ?? 999) - (order.get(b.categoryId ?? "") ?? 999) || a.sort - b.sort)
    .map((it) => {
      const c = it.categoryId ? cats.get(it.categoryId) : undefined;
      return {
        item_id: it.id,
        category_en: c?.nameEn ?? "",
        category_ar: c?.nameAr ?? "",
        category_ur: c?.nameUr ?? "",
        name_en: it.nameEn,
        name_ar: it.nameAr,
        name_ur: it.nameUr,
        description_en: it.descEn,
        description_ar: it.descAr,
        description_ur: it.descUr,
        price: String(it.price),
        compare_at_price: it.compareAtPrice === null ? "" : String(it.compareAtPrice),
        deal: it.isDeal ? "yes" : "no",
        portions: portionsText(it.portions),
        spice_levels: it.spiceLevels.join("; "),
        allergens: it.allergens.join("; "),
        available: it.available ? "yes" : "no",
      };
    });
}

const SAMPLE: Row[] = [
  { item_id: "", category_en: "Starters", category_ar: "المقبلات", category_ur: "اسٹارٹرز", name_en: "Chicken Samosa", name_ar: "سمبوسة دجاج", name_ur: "چکن سموسہ", description_en: "Two crispy samosas with mint chutney", description_ar: "", description_ur: "", price: "350", compare_at_price: "", deal: "no", portions: "", spice_levels: "mild; medium; hot", allergens: "gluten", available: "yes" },
  { item_id: "", category_en: "Mains", category_ar: "الأطباق الرئيسية", category_ur: "مین کورس", name_en: "Chicken Biryani", name_ar: "برياني دجاج", name_ur: "چکن بریانی", description_en: "Basmati rice slow-cooked with chicken", description_ar: "", description_ur: "", price: "650", compare_at_price: "", deal: "no", portions: "Half|نصف|ہاف=650; Full|كامل|فل=1200", spice_levels: "medium; hot", allergens: "dairy", available: "yes" },
];

const HELP: [string, string][] = [
  ["item_id", "Leave empty for a new dish. Keep it as exported to update that dish."],
  ["category_en", "Category in English. A new name creates the category. Empty = no category."],
  ["category_ar / category_ur", "Optional. Arabic and Urdu category names."],
  ["name_en", "Required. Dish name in English (80 characters max)."],
  ["name_ar / name_ur", "Optional. Guests see the English name when these are empty."],
  ["description_en", "Optional. When empty, the dish name is used."],
  ["price", "Required. Number only, no currency (e.g. 650 or 12.50)."],
  ["compare_at_price", "Optional. Old price shown crossed out; must be higher than price."],
  ["deal", "yes or no."],
  ["portions", "Optional, up to 4 sizes: Name=price; Name=price. Names in 3 languages: English|Arabic|Urdu=price."],
  ["spice_levels", "Optional: mild; medium; hot"],
  ["allergens", `Optional: ${ALLERGENS.join("; ")}`],
  ["available", "yes (default) or no (sold out)."],
  ["", ""],
  ["Notes", "Nothing is deleted by an import. Photos, schedules and kitchen stations are kept. Save as Excel (.xlsx), or as CSV UTF-8 so Arabic and Urdu stay readable."],
];

export async function toXlsx(rows: Row[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Table & Bell";
  const ws = wb.addWorksheet("Menu");
  ws.columns = COLUMNS.map((c) => ({ header: c, key: c, width: c.startsWith("description") ? 40 : c === "item_id" ? 38 : c === "portions" ? 34 : 18 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  for (const r of rows) ws.addRow(r);
  // Prices as text keep "12.50" exactly as typed when the file comes back.
  ws.getColumn("price").numFmt = "@";
  const help = wb.addWorksheet("How to fill");
  help.columns = [
    { header: "Column", key: "a", width: 26 },
    { header: "What to enter", key: "b", width: 100 },
  ];
  help.getRow(1).font = { bold: true };
  for (const [a, b] of HELP) help.addRow({ a, b });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const csvCell = (v: string) => {
  // Quote everything; a leading = + - @ would run as a formula in Excel, so prefix it.
  const s = /^[=+\-@]/.test(v) && !/^-?\d/.test(v) ? `'${v}` : v;
  return `"${s.replace(/"/g, '""')}"`;
};
export const toCsv = (rows: Row[]) => "﻿" + [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c] ?? "")).join(","))].join("\r\n") + "\r\n";

export const templateRows = () => SAMPLE;

// ---------------------------------------------------------------------------
// Reading an uploaded file
// ---------------------------------------------------------------------------

/** Splits CSV text (comma, semicolon or tab, quotes allowed) into rows of cells. */
function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => first.split(d).length);
  const delim = [",", ";", "\t"][counts.indexOf(Math.max(...counts))];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const cellText = (v: ExcelJS.CellValue): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return v.result === undefined || v.result === null ? "" : String(v.result);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  }
  return String(v);
};

async function readXlsx(buf: Buffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Menu") ?? wb.worksheets[0];
  if (!ws) return [];
  const out: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    if (out.length > MAX_ROWS + 5) return;
    const cells: string[] = [];
    for (let c = 1; c <= Math.max(row.cellCount, COLUMNS.length); c++) cells.push(cellText(row.getCell(c).value));
    out.push(cells);
  });
  return out;
}

export type ReadResult = { ok: true; rows: { line: number; row: Row }[] } | { ok: false; error: string };

export async function readUpload(name: string, buf: Buffer): Promise<ReadResult> {
  if (buf.length > MAX_FILE_BYTES) return { ok: false, error: "file_too_big" };
  const lower = name.toLowerCase();
  let grid: string[][];
  try {
    if (lower.endsWith(".xlsx")) grid = await readXlsx(buf);
    else if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
      const text = buf.toString("utf8").replace(/^﻿/, "");
      // Excel's plain "CSV" (not "CSV UTF-8") turns Arabic and Urdu into "?" or broken bytes.
      if (text.includes("�")) return { ok: false, error: "not_utf8" };
      grid = parseCsv(text);
    } else return { ok: false, error: "bad_type" };
  } catch {
    return { ok: false, error: "unreadable" };
  }
  const head = (grid[0] ?? []).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const idx = new Map<Col, number>();
  for (const c of COLUMNS) {
    const i = head.indexOf(c);
    if (i >= 0) idx.set(c, i);
  }
  if (!idx.has("name_en") || !idx.has("price")) return { ok: false, error: "bad_header" };
  const rows: { line: number; row: Row }[] = [];
  for (let n = 1; n < grid.length; n++) {
    const cells = grid[n];
    if (!cells.some((x) => x.trim() !== "")) continue;
    const row = Object.fromEntries(COLUMNS.map((c) => [c, idx.has(c) ? String(cells[idx.get(c) as number] ?? "").trim() : ""])) as Row;
    rows.push({ line: n + 1, row });
  }
  if (rows.length > MAX_ROWS) return { ok: false, error: "too_many_rows" };
  return { ok: true, rows };
}

// ---------------------------------------------------------------------------
// Checking rows against the current menu
// ---------------------------------------------------------------------------

export interface RowError {
  line: number;
  field: Col | "row";
  code: string;
}

interface ItemPayload {
  id?: string;
  category: string;
  name_en: string;
  name_ar: string;
  name_ur: string;
  desc_en: string;
  desc_ar: string;
  desc_ur: string;
  price: number;
  compare_at_price: number | "";
  is_deal: boolean;
  portions: Portion[];
  spice_levels: string[];
  allergens: string[];
  available: boolean;
}

export interface ImportPlan {
  errors: RowError[];
  creates: number;
  updates: number;
  newCategories: string[];
  categories: { en: string; ar: string; ur: string }[];
  items: ItemPayload[];
}

const t = (v: string, max: number) => cleanText(v, max);
const num = (v: string): number | null => {
  const s = v.replace(/[,\s]/g, "").replace(/^(PKR|SAR|Rs\.?|ر\.س)/i, "");
  if (s === "") return null;
  const n = Math.round(Number(s) * 100) / 100;
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : null;
};
const yes = (v: string, dflt: boolean) => {
  const s = v.trim().toLowerCase();
  if (!s) return dflt;
  if (["yes", "y", "true", "1", "نعم", "ہاں"].includes(s)) return true;
  if (["no", "n", "false", "0", "لا", "نہیں"].includes(s)) return false;
  return null;
};
const list = (v: string) =>
  v
    .split(/[;,]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

function portionsOf(v: string): Portion[] | null {
  if (!v.trim()) return [];
  const parts = v.split(";").map((x) => x.trim()).filter(Boolean);
  if (parts.length > 4) return null;
  const out: Portion[] = [];
  for (const p of parts) {
    const eq = p.lastIndexOf("=");
    if (eq < 1) return null;
    const names = p.slice(0, eq).split("|").map((x) => t(x, 20));
    const price = num(p.slice(eq + 1));
    const en = names[0];
    if (!en || price === null) return null;
    const id = (en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `size-${out.length + 1}`).slice(0, 20);
    if (out.some((o) => o.id === id)) return null;
    out.push({ id, en, ar: names[1] || en, ur: names[2] || en, price } as Portion);
  }
  return out;
}

export async function planImport(r: Restaurant, rows: { line: number; row: Row }[]): Promise<ImportPlan> {
  const db = adminClient();
  const [cats, items] = await Promise.all([
    db.from("menu_categories").select("id, name_en").eq("restaurant_id", r.id),
    db.from("menu_items").select("id, name_en, category_id").eq("restaurant_id", r.id),
  ]);
  const catRows = (cats.data ?? []) as { id: string; name_en: string }[];
  const itemRows = (items.data ?? []) as { id: string; name_en: string; category_id: string | null }[];
  const catNameById = new Map(catRows.map((c) => [c.id, c.name_en.toLowerCase()]));
  const existingCats = new Set(catRows.map((c) => c.name_en.toLowerCase()));
  const byId = new Map(itemRows.map((i) => [i.id, i]));
  const byKey = new Map(itemRows.map((i) => [`${i.category_id ? catNameById.get(i.category_id) : ""}::${i.name_en.toLowerCase()}`, i.id]));

  const errors: RowError[] = [];
  const out: ItemPayload[] = [];
  const catMap = new Map<string, { en: string; ar: string; ur: string }>();
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  let creates = 0;
  let updates = 0;

  for (const { line, row } of rows) {
    const err = (field: RowError["field"], code: string) => errors.push({ line, field, code });
    const before = errors.length;
    const name_en = t(row.name_en, 80);
    if (!name_en) err("name_en", "required");
    const price = num(row.price);
    if (price === null) err("price", "bad_number");
    const compare = row.compare_at_price.trim() ? num(row.compare_at_price) : "";
    if (compare === null) err("compare_at_price", "bad_number");
    else if (compare !== "" && price !== null && compare <= price) err("compare_at_price", "not_higher");
    const deal = yes(row.deal, false);
    if (deal === null) err("deal", "yes_no");
    const available = yes(row.available, true);
    if (available === null) err("available", "yes_no");
    const portions = portionsOf(row.portions);
    if (portions === null) err("portions", "bad_portions");
    const spice = list(row.spice_levels);
    if (spice.some((s) => !(SPICE_LEVELS as readonly string[]).includes(s))) err("spice_levels", "bad_spice");
    const allergens = list(row.allergens);
    if (allergens.some((a) => !(ALLERGENS as readonly string[]).includes(a))) err("allergens", "bad_allergen");
    const category = t(row.category_en, 40);

    // Which dish this row is: the exported id, else the same category + English name.
    let id: string | undefined;
    const rawId = row.item_id.trim();
    if (rawId) {
      if (!UUID.test(rawId) || !byId.has(rawId)) err("item_id", "unknown_id");
      else id = rawId;
    } else id = byKey.get(`${category.toLowerCase()}::${name_en.toLowerCase()}`);
    const key = `${category.toLowerCase()}::${name_en.toLowerCase()}`;
    if (seenKeys.has(key) || (id && seenIds.has(id))) err("row", "duplicate");
    seenKeys.add(key);
    if (id) seenIds.add(id);
    if (errors.length > before) continue;

    if (category && !catMap.has(category.toLowerCase())) catMap.set(category.toLowerCase(), { en: category, ar: t(row.category_ar, 40), ur: t(row.category_ur, 40) });
    const desc_en = t(row.description_en, 300) || name_en;
    out.push({
      ...(id ? { id } : {}),
      category,
      name_en,
      name_ar: t(row.name_ar, 80) || name_en,
      name_ur: t(row.name_ur, 80) || name_en,
      desc_en,
      desc_ar: t(row.description_ar, 300) || desc_en,
      desc_ur: t(row.description_ur, 300) || desc_en,
      price: price as number,
      compare_at_price: compare as number | "",
      is_deal: deal as boolean,
      portions: portions as Portion[],
      spice_levels: SPICE_LEVELS.filter((s) => spice.includes(s)),
      allergens: [...new Set(allergens)],
      available: available as boolean,
    });
    if (id) updates++;
    else creates++;
  }

  const newCategories = [...catMap.values()].filter((c) => !existingCats.has(c.en.toLowerCase())).map((c) => c.en);
  if (existingCats.size + newCategories.length > MAX_CATEGORIES) errors.push({ line: 0, field: "category_en", code: "too_many_categories" });
  if (itemRows.length + creates > MAX_ROWS) errors.push({ line: 0, field: "row", code: "too_many_items" });
  return { errors, creates, updates, newCategories, categories: [...catMap.values()], items: out };
}

export async function applyImport(r: Restaurant, plan: ImportPlan): Promise<{ ok: true; created: number; updated: number; categories: number } | { ok: false; error: string }> {
  if (plan.errors.length) return { ok: false, error: "has_errors" };
  const { data, error } = await adminClient().rpc("tp_menu_import", { p_restaurant_id: r.id, p_categories: plan.categories, p_items: plan.items });
  if (error) {
    const code = ["too_many_categories", "too_many_items", "not_found"].find((c) => error.message.includes(c));
    if (!code) console.error("[tablepulse] menu import failed:", error.message);
    return { ok: false, error: code ?? "server_error" };
  }
  await broadcastChange(r.id);
  const j = (data ?? {}) as { created?: number; updated?: number; categories?: number };
  return { ok: true, created: j.created ?? 0, updated: j.updated ?? 0, categories: j.categories ?? 0 };
}
