"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function acceptInviteAction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const token = String(formData.get("token") ?? "");
  const display_name = String(formData.get("display_name") ?? "").trim();
  const instrument = String(formData.get("instrument") ?? "").trim() || null;

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("bm_invitations")
    .select("id, email, band_id, role, accepted_at")
    .eq("token", token)
    .maybeSingle();

  if (!invite || invite.accepted_at) redirect("/dashboard");

  await admin.from("bm_profiles").upsert({
    id: user.id,
    display_name,
    instrument,
  });

  await admin.from("bm_memberships").upsert(
    {
      band_id: invite.band_id,
      user_id: user.id,
      role: invite.role ?? "member",
    },
    { onConflict: "band_id,user_id" },
  );

  await admin
    .from("bm_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);

  redirect("/dashboard");
}
