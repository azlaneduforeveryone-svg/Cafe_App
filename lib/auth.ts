import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { adminClient } from "./supabase/admin";
import { toRestaurant, type RestaurantRow } from "./queue";
import { can, homeFor, type Permission } from "./permissions";
import type { Restaurant, Staff } from "./types";
import { needsCode } from "./mfa";
import { isHqLogin } from "./hq";

export interface StaffContext {
  staff: Staff;
  restaurant: Restaurant;
}

/**
 * The logged-in staff member and their restaurant, or null.
 * getUser() checks the token with Supabase, so a forged cookie can't pass.
 * Cached per request, so pages and the top bar share one lookup.
 */
export const getStaff = cache(async (): Promise<StaffContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Two-factor is on but the 6-digit code wasn't entered yet: not logged in (QA report SEC-07).
  if (await needsCode(supabase)) return null;

  // Staff row and restaurant in one round trip (saves a second database call on every staff page).
  const { data: row } = await adminClient().from("staff").select("name, role, phone, ui_theme, restaurant:restaurants(*)").eq("user_id", user.id).maybeSingle();
  if (!row || !row.restaurant) return null;
  const restaurant = toRestaurant(row.restaurant as unknown as RestaurantRow);

  return {
    staff: {
      userId: user.id,
      email: user.email ?? "",
      name: row.name as string,
      restaurantId: restaurant.id,
      role: row.role as Staff["role"],
      phone: (row.phone as string | null) ?? "",
      uiTheme: (row as { ui_theme?: string }).ui_theme === "mono" ? "mono" : "warm",
    },
    restaurant,
  };
});

export async function requireStaff(permission?: Permission): Promise<StaffContext> {
  const ctx = await getStaff();
  if (!ctx) {
    // Password done, code missing: go straight to the code step.
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && (await needsCode(supabase))) redirect("/login?step=code");
    // A Table & Bell HQ login with no restaurant goes to the back office.
    if (user && (await isHqLogin(user.id, user.email))) redirect("/hq");
    redirect("/login");
  }
  // Suspended by Table & Bell HQ: a notice instead of the app.
  if (ctx.restaurant.suspended) redirect("/suspended");
  // A page this role can't use sends them to their own first screen.
  if (permission && !can(ctx.staff.role, permission)) redirect(homeFor(ctx.staff.role));
  return ctx;
}
