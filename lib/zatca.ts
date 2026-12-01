/**
 * Saudi Arabia, ZATCA e-invoicing Phase 1 (generation): the simplified tax invoice a restaurant gives
 * its guest, and the QR code ZATCA requires on it (TLV fields 1 to 5, base64).
 * Phase 2 (integration with Fatoora: signed XML, reporting within 24 hours) is a separate step.
 */

/** A Saudi VAT number: 15 digits, starting and ending with 3. */
export const isSaudiVat = (v: string | null | undefined) => /^3\d{13}3$/.test((v ?? "").trim());

/** The VAT number to print for a Saudi restaurant: its business VAT number, else the receipt tax number. */
export function saudiVatOf(r: { country: string; business: { vatNumber: string }; billTax: { taxRegNo?: string } }): string | null {
  if (r.country !== "SA") return null;
  for (const v of [r.business.vatNumber, r.billTax.taxRegNo]) if (isSaudiVat(v)) return (v as string).trim();
  return null;
}

function tlv(tag: number, value: string): Buffer {
  let bytes = Buffer.from(value, "utf8");
  // One length byte: a value can't exceed 255 bytes (cut at a character boundary).
  while (bytes.length > 255) {
    value = value.slice(0, -1);
    bytes = Buffer.from(value, "utf8");
  }
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes]);
}

/** ISO 8601 in UTC without milliseconds, e.g. 2026-12-01T10:04:00Z. */
export const zatcaTime = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

/**
 * The QR payload: 1 seller name, 2 VAT number, 3 time stamp, 4 invoice total with VAT, 5 VAT total.
 * Tips are not part of the taxable supply, so the total here excludes them.
 */
export function zatcaQrPayload(o: { seller: string; vat: string; time: number; total: number; vatTotal: number }): string {
  return Buffer.concat([
    tlv(1, o.seller),
    tlv(2, o.vat),
    tlv(3, zatcaTime(o.time)),
    tlv(4, o.total.toFixed(2)),
    tlv(5, o.vatTotal.toFixed(2)),
  ]).toString("base64");
}

/** Reads a payload back (for tests and support). */
export function readZatcaQr(b64: string): Record<number, string> {
  const buf = Buffer.from(b64, "base64");
  const out: Record<number, string> = {};
  for (let i = 0; i + 2 <= buf.length; ) {
    const tag = buf[i];
    const len = buf[i + 1];
    out[tag] = buf.subarray(i + 2, i + 2 + len).toString("utf8");
    i += 2 + len;
  }
  return out;
}
