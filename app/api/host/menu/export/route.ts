import { fail, withStaff } from "@/lib/api";
import { exportRows, templateRows, toCsv, toXlsx } from "@/lib/menuIO";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET ?format=xlsx|csv  (the whole menu)  or  ?format=template  (an Excel file with two sample rows). */
export async function GET(req: Request) {
  return withStaff("menu.edit", async ({ restaurant }) => {
    const format = new URL(req.url).searchParams.get("format");
    if (format !== "xlsx" && format !== "csv" && format !== "template") return fail("invalid", 400);
    const rows = format === "template" ? templateRows() : await exportRows(restaurant);
    const day = new Date().toISOString().slice(0, 10);
    const base = format === "template" ? "menu-template" : `menu-${restaurant.slug}-${day}`;
    const body = format === "csv" ? toCsv(rows) : await toXlsx(rows);
    const xlsx = format !== "csv";
    return new Response(new Uint8Array(typeof body === "string" ? Buffer.from(body, "utf8") : body), {
      headers: {
        "Content-Type": xlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.${xlsx ? "xlsx" : "csv"}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
