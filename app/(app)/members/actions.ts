"use server";

import { revalidatePath } from "next/cache";
import { requireBand } from "@/lib/band";

export async function createInvite(formData: FormData) {
  const { supabase, bandId, role, user } = await requireBand();
  if (role !== "admin") return;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return;

  await supabase.from("bm_invitations").insert({
    band_id: bandId,
    email,
    invited_by: user.id,
  });
  revalidatePath("/members");
}

export async function revokeInvite(formData: FormData) {
  const { supabase, bandId, role } = await requireBand();
  if (role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_invitations").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/members");
}

export async function removeMember(formData: FormData) {
  const { supabase, bandId, role, user } = await requireBand();
  if (role !== "admin") return;
  const user_id = String(formData.get("user_id") ?? "");
  if (!user_id || user_id === user.id) return;
  await supabase
    .from("bm_memberships")
    .delete()
    .eq("band_id", bandId)
    .eq("user_id", user_id);
  revalidatePath("/members");
}
