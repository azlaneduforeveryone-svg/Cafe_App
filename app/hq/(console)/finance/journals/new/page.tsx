import { JournalForm } from "@/components/hq/FinanceForms";
import { listAccounts, pkDate } from "@/lib/accounting";

export const dynamic = "force-dynamic";

export default async function NewJournalPage() {
  const accounts = await listAccounts();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">New journal</h1>
      <p className="text-stone-600 max-w-3xl">
        For anything that isn&apos;t an invoice, credit note or expense: owner&apos;s capital, drawings, Safepay payouts to the bank (debit Bank, credit Safepay clearing, fees to Payment processing fees), accruals and corrections. Amounts in the chosen currency; they are converted to PKR at the rate you type.
      </p>
      {/* eslint-disable-next-line react-hooks/purity -- server render: today's date is the point */}
      <JournalForm accounts={accounts} today={pkDate(Date.now())} />
    </div>
  );
}
