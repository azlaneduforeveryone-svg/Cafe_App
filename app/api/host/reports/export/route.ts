import { fail, withStaff } from "@/lib/api";
import { buildReport, dailyCSV, dishesCSV, parseRange } from "@/lib/reports";
import { salesCSV, salesReport, taxCSV } from "@/lib/sales";

export const dynamic = "force-dynamic";

/** GET ?type=daily|dishes|sales|tax&from=YYYY-MM-DD&to=YYYY-MM-DD  ->  CSV download */
export async function GET(req: Request) {
  return withStaff("reports.view", async ({ restaurant }) => {
    const q = Object.fromEntries(new URL(req.url).searchParams);
    const type = q.type === "dishes" || q.type === "daily" || q.type === "sales" || q.type === "tax" ? q.type : null;
    if (!type) return fail("invalid", 400);
    const range = parseRange(restaurant.country, { ...q, range: "custom" });
    let body: string;
    if (type === "sales" || type === "tax") {
      const s = await salesReport(restaurant, range);
      body = type === "sales" ? salesCSV(s) : taxCSV(s);
    } else {
      const rep = await buildReport(restaurant, range);
      body = type === "daily" ? dailyCSV(rep) : dishesCSV(rep);
    }
    const name = `tablepulse-${restaurant.slug}-${type}-${range.from}_to_${range.to}.csv`;
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
