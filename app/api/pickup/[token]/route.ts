import { fail } from "@/lib/api";
import { pickupSnapshot } from "@/lib/counter";

export const dynamic = "force-dynamic";

/** The takeaway status page (from the slip QR). Read-only: there is nothing a guest can change. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const snap = await pickupSnapshot((await params).token);
  if (!snap) return fail("not_found", 404);
  return Response.json(snap, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
