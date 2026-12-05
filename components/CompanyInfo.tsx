import type { Dict } from "@/lib/i18n";
import { COMPANY, companyTel } from "@/lib/company";

/** Legal company details for public footers (homepage, plans, legal pages). */
export function CompanyInfo({ t, className = "" }: { t: Dict; className?: string }) {
  return (
    <div className={`text-[11px] leading-relaxed text-stone-500 space-y-0.5 ${className}`}>
      <p>
        {t.companyOperatedBy} <span className="font-semibold text-stone-600">{COMPANY.legalName}</span>
      </p>
      <p className="ltr">
        SECP CUIN {COMPANY.secpCuin} · FBR NTN {COMPANY.fbrNtn} · PSEB {COMPANY.psebRegNo}
      </p>
      <p>
        {t.companyOffice}: <span className="ltr">{COMPANY.address}</span>
      </p>
      <p>
        <a href={companyTel} className="hover:underline">
          <bdi dir="ltr">{COMPANY.phone}</bdi>
        </a>
        {" · "}
        <a href={`mailto:${COMPANY.email}`} className="hover:underline">
          {COMPANY.email}
        </a>
      </p>
    </div>
  );
}
