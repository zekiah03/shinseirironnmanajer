"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function onboardAction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const display_name = String(formData.get("display_name") ?? "").trim();
  const instrument = String(formData.get("instrument") ?? "").trim() || null;
  const band_name = String(formData.get("band_name") ?? "").trim();

  if (!display_name || !band_name) return;

  await supabase.from("bm_profiles").upsert({
    id: user.id,
    display_name,
    instrument,
  });

  const { data: band, error: bandErr } = await supabase
    .from("bm_bands")
    .insert({ name: band_name })
    .select("id")
    .single();
  if (bandErr || !band) throw bandErr ?? new Error("Failed to create band");

  await supabase.from("bm_memberships").insert({
    band_id: band.id,
    user_id: user.id,
    role: "admin",
  });

  redirect("/dashboard");
}
