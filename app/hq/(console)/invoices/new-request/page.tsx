import Link from "next/link";
import { NewRequestForm } from "@/components/hq/DocActions";
import { requireHq } from "@/lib/hq";
import { restaurantChoices, sellerBank } from "@/lib/hqInvoices";
import { getPlan } from "@/lib/plans";

export const dynamic = "force-dynamic";

/** HQ: ask a restaurant to pay by bank transfer or cash (a proforma, not a tax invoice). */
export default async function NewRequestPage() {
  await requireHq({ perm: "invoices" });
  const restaurants = await restaurantChoices();
  // Pre-fills the Business price; change the amount for a Starter restaurant.
  const business = (await getPlan("business")).pricePKR;
  const prices = { PK: { pro: business, currency: "PKR" }, SA: { pro: business, currency: "PKR" } };
  return (
    <div className="space-y-4">
      <Link href="/hq/invoices?tab=requests" className="text-xs font-bold text-ember hover:underline">
        Payment requests
      </Link>
      <h1 className="text-2xl font-extrabold">New payment request</h1>
      <p className="text-stone-600 max-w-2xl">
        A payment request asks the restaurant to pay. It is not a tax invoice and doesn&apos;t change their plan. When the money arrives, open it and press
        &quot;Mark paid&quot;: that issues the tax invoice and extends Pro.
      </p>
      {!sellerBank() && (
        <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 max-w-2xl text-xs font-semibold">
          No bank details are set, so the request won&apos;t say where to pay. Add the server setting SELLER_BANK in Vercel (account title, bank, IBAN).
        </p>
      )}
      <NewRequestForm restaurants={restaurants} prices={prices} />
    </div>
  );
}
