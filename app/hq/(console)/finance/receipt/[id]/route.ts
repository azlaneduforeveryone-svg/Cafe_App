import { NextResponse, type NextRequest } from "next/server";
import { receiptLink } from "@/lib/accounting";
import { currentHq, hqCan } from "@/lib/hq";

/** Opens one expense receipt through a 5-minute signed link (the storage is private). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const hq = await currentHq();
  if (!hq || !hq.mfa || !hqCan(hq, "finance")) return new NextResponse("Not found", { status: 404 });
  const { id } = await params;
  const url = /^[0-9a-f-]{36}$/i.test(id) ? await receiptLink(id) : null;
  if (!url) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
}
