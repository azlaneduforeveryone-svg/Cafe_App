import Link from "next/link";
import { requireHq } from "@/lib/hq";

const TABS = [
  ["/hq/finance", "Overview"],
  ["/hq/finance/post", "To post"],
  ["/hq/finance/expenses", "Expenses"],
  ["/hq/finance/journals", "Journals"],
  ["/hq/finance/reports", "Reports"],
  ["/hq/finance/taxes", "Taxes"],
  ["/hq/finance/accounts", "Accounts"],
] as const;

/** HQ Finance: Table & Bell's own books in PKR. Needs the Finance permission. */
export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  await requireHq({ perm: "finance" });
  return (
    <div className="space-y-5">
      <nav aria-label="Finance" className="flex flex-wrap gap-2 no-print">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-line hover:border-ember">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
