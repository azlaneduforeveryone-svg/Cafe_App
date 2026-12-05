/**
 * The legal company behind Table & Bell. Public by law and by design: shown in the site footer,
 * the Terms of Service, the Privacy Policy and the homepage structured data.
 * Change it here only; every page reads from this file.
 */
export const COMPANY = {
  legalName: "Mahmood & Sons Technologies (Private) Limited",
  secpCuin: "0369490",
  fbrNtn: "K733022",
  psebRegNo: "Z-25-23860/26",
  address: "Double Flat, 2nd Floor, Satti Plaza, Gul Ahmed Block, Phase 4-C (C11-4), Ghauri Town, Islamabad, Pakistan",
  phone: "+92 341 1687669",
  email: "hello@tableandbell.com",
  website: "https://tableandbell.com",
} as const;

/** "+92 341 1687669" as a tel: link target. */
export const companyTel = `tel:${COMPANY.phone.replace(/[^\d+]/g, "")}`;
