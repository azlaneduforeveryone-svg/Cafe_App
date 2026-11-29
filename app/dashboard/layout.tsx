import type { Metadata } from "next";
import { getStaff } from "@/lib/auth";
import { toPublic } from "@/lib/queue";
import { restaurantMetadata } from "@/lib/whiteLabel";

/** The dashboard tab shows the restaurant's own name and logo (Table & Bell only on the demo). */
export async function generateMetadata(): Promise<Metadata> {
  const staff = await getStaff();
  if (!staff) return { robots: { index: false, follow: false } };
  return restaurantMetadata(toPublic(staff.restaurant), "Host stand");
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
