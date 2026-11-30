import { NextResponse, type NextRequest } from "next/server";
import { fyOf, fyRange, pkDate } from "@/lib/accounting";
import { reportCsv } from "@/lib/accountingCsv";
import { currentHq, hqCan, logHq } from "@/lib/hq";

/** CSV download of a finance report. Same gate as the Finance pages (2FA + Finance permission). */
export async function GET(req: NextRequest) {
  const hq = await currentHq();
  if (!hq || !hq.mfa || !hqCan(hq, "finance")) return new NextResponse("Not found", { status: 404 });
  const q = req.nextUrl.searchParams;
  const today = pkDate(Date.now());
  const [fyFrom, fyTo] = fyRange(fyOf(today));
  const iso = (v: string | null, d: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d);
  const p = { from: iso(q.get("from"), fyFrom), to: iso(q.get("to"), fyTo), asOf: iso(q.get("asOf"), today), account: q.get("account") ?? "" };
  const r = q.get("r") ?? "pl";
  const out = await reportCsv(r, p);
  if (!out) return new NextResponse("Not found", { status: 404 });
  await logHq(hq, "report_exported", { type: "report", id: r, label: out.name });
  return new NextResponse(`﻿${out.body}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${out.name}"`, "Cache-Control": "no-store" },
  });
}
