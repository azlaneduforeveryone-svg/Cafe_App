import { AccountForm, AccountToggle, LockForm } from "@/components/hq/FinanceForms";
import { ACC_TYPES, listAccounts, lockDate } from "@/lib/accounting";
import { requireHq } from "@/lib/hq";
import { dmy } from "../fmt";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const hq = await requireHq({ perm: "finance" });
  const [accounts, lock] = await Promise.all([listAccounts(true), lockDate()]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Chart of accounts</h1>
      <section className="p-4 rounded-2xl bg-white border border-line space-y-2">
        <h2 className="font-extrabold">Period lock</h2>
        <p className="text-xs text-stone-600">
          {lock ? `Nothing dated on or before ${dmy(lock)} can be posted.` : "No lock yet. After you finish a month or a year, lock it so nothing changes behind you."}
        </p>
        {hq.owner ? <LockForm current={lock} /> : <p className="text-xs text-stone-500">Only the owner can move the lock date.</p>}
      </section>
      <section className="p-4 rounded-2xl bg-white border border-line space-y-3">
        <AccountForm />
        {ACC_TYPES.map((t) => (
          <div key={t}>
            <h3 className="font-extrabold capitalize mt-2">{t}</h3>
            <table className="w-full text-xs mt-1">
              <tbody>
                {accounts
                  .filter((a) => a.type === t)
                  .map((a) => (
                    <tr key={a.id} className={`border-t border-line ${a.active ? "" : "text-stone-400"}`}>
                      <td className="py-1.5 pe-3 font-mono w-16">{a.code}</td>
                      <td className="py-1.5 pe-3">
                        {a.name}
                        {a.role && <span className="ms-2 px-1.5 py-0.5 rounded bg-stone-100 text-[10px] font-bold text-stone-600">used automatically</span>}
                        {!a.active && " (off)"}
                      </td>
                      <td className="py-1.5 text-end">{!a.role && <AccountToggle id={a.id} active={a.active} />}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    </div>
  );
}
