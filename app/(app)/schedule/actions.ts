"use server";

import { revalidatePath } from "next/cache";
import { requireBand } from "@/lib/band";

function toIso(local: string | null): string | null {
  if (!local) return null;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export async function createEvent(formData: FormData) {
  const { supabase, bandId, user } = await requireBand();
  const title = String(formData.get("title") ?? "").trim();
  const kind = String(formData.get("kind") ?? "rehearsal");
  const location = String(formData.get("location") ?? "").trim() || null;
  const starts_at = toIso(String(formData.get("starts_at") ?? "") || null);
  const ends_at = toIso(String(formData.get("ends_at") ?? "") || null);
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!title || !starts_at) return;

  await supabase.from("bm_events").insert({
    band_id: bandId,
    title,
    kind,
    location,
    starts_at,
    ends_at,
    notes,
    created_by: user.id,
  });
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}

export async function deleteEvent(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_events").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}

export async function setAttendance(formData: FormData) {
  const { supabase, user } = await requireBand();
  const event_id = String(formData.get("event_id") ?? "");
  const status = String(formData.get("status") ?? "pending");
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!event_id) return;

  await supabase.from("bm_attendance").upsert(
    {
      event_id,
      user_id: user.id,
      status,
      note,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "event_id,user_id" },
  );
  revalidatePath(`/schedule/${event_id}`);
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}
