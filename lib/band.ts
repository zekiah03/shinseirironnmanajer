import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Member = {
  user_id: string;
  role: "admin" | "member";
  display_name: string;
  instrument: string | null;
};

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function getCurrentBand() {
  const { supabase, user } = await requireUser();

  const { data: profile } = await supabase
    .from("bm_profiles")
    .select("id, display_name, instrument")
    .eq("id", user.id)
    .maybeSingle();

  const { data: memberships } = await supabase
    .from("bm_memberships")
    .select("band_id, role, bm_bands(id, name)")
    .eq("user_id", user.id);

  return { supabase, user, profile, memberships: memberships ?? [] };
}

export async function requireBand() {
  const ctx = await getCurrentBand();
  if (!ctx.profile) redirect("/onboarding");
  if (!ctx.memberships.length) redirect("/onboarding");
  // For now: take the first band the user belongs to.
  const raw = ctx.memberships[0] as unknown as {
    band_id: string;
    role: "admin" | "member";
    bm_bands: { id: string; name: string } | { id: string; name: string }[];
  };
  const band = Array.isArray(raw.bm_bands) ? raw.bm_bands[0] : raw.bm_bands;
  return {
    ...ctx,
    band,
    role: raw.role,
    bandId: raw.band_id,
  };
}

export async function getBandMembers(bandId: string): Promise<Member[]> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("bm_memberships")
    .select("user_id, role, bm_profiles(display_name, instrument)")
    .eq("band_id", bandId);

  return (
    data?.map((m) => {
      const p = (m as unknown as { bm_profiles: { display_name: string; instrument: string | null } | null }).bm_profiles;
      return {
        user_id: m.user_id as string,
        role: m.role as "admin" | "member",
        display_name: p?.display_name ?? "",
        instrument: p?.instrument ?? null,
      };
    }) ?? []
  );
}
