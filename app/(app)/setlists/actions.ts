"use server";

import { revalidatePath } from "next/cache";
import { requireBand } from "@/lib/band";

function numOrNull(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export async function createSong(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  await supabase.from("bm_songs").insert({
    band_id: bandId,
    title,
    artist: String(formData.get("artist") ?? "").trim() || null,
    duration_seconds: numOrNull(formData.get("duration_seconds")),
    song_key: String(formData.get("song_key") ?? "").trim() || null,
    bpm: numOrNull(formData.get("bpm")),
    notes: String(formData.get("notes") ?? "").trim() || null,
  });
  revalidatePath("/setlists");
}

export async function deleteSong(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_songs").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/setlists");
}

export async function createSetlist(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const name = String(formData.get("name") ?? "").trim();
  const event_id = String(formData.get("event_id") ?? "") || null;
  if (!name) return;
  await supabase.from("bm_setlists").insert({
    band_id: bandId,
    name,
    event_id,
  });
  revalidatePath("/setlists");
}

export async function deleteSetlist(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_setlists").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/setlists");
}

export async function addSongToSetlist(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const setlist_id = String(formData.get("setlist_id") ?? "");
  const song_id = String(formData.get("song_id") ?? "");
  if (!setlist_id || !song_id) return;

  // Verify the setlist belongs to this band
  const { data: sl } = await supabase
    .from("bm_setlists")
    .select("id")
    .eq("id", setlist_id)
    .eq("band_id", bandId)
    .maybeSingle();
  if (!sl) return;

  const { data: existing } = await supabase
    .from("bm_setlist_songs")
    .select("position")
    .eq("setlist_id", setlist_id)
    .order("position", { ascending: false })
    .limit(1);
  const next = (existing?.[0]?.position ?? 0) + 1;

  await supabase.from("bm_setlist_songs").insert({
    setlist_id,
    song_id,
    position: next,
  });
  revalidatePath(`/setlists/${setlist_id}`);
}

export async function removeSongFromSetlist(formData: FormData) {
  const { supabase } = await requireBand();
  const id = String(formData.get("id") ?? "");
  const setlist_id = String(formData.get("setlist_id") ?? "");
  if (!id) return;
  await supabase.from("bm_setlist_songs").delete().eq("id", id);
  revalidatePath(`/setlists/${setlist_id}`);
}

export async function moveSong(formData: FormData) {
  const { supabase } = await requireBand();
  const id = String(formData.get("id") ?? "");
  const setlist_id = String(formData.get("setlist_id") ?? "");
  const dir = String(formData.get("dir") ?? "");
  if (!id || !setlist_id) return;

  const { data: items } = await supabase
    .from("bm_setlist_songs")
    .select("id, position")
    .eq("setlist_id", setlist_id)
    .order("position");
  if (!items) return;

  const idx = items.findIndex((s) => s.id === id);
  if (idx < 0) return;
  const swapWith = dir === "up" ? idx - 1 : idx + 1;
  if (swapWith < 0 || swapWith >= items.length) return;

  const a = items[idx];
  const b = items[swapWith];
  // Two-step swap to avoid unique constraint conflict
  await supabase.from("bm_setlist_songs").update({ position: -1 }).eq("id", a.id);
  await supabase.from("bm_setlist_songs").update({ position: a.position }).eq("id", b.id);
  await supabase.from("bm_setlist_songs").update({ position: b.position }).eq("id", a.id);
  revalidatePath(`/setlists/${setlist_id}`);
}
