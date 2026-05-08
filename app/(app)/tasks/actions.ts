"use server";

import { revalidatePath } from "next/cache";
import { requireBand } from "@/lib/band";

export async function createTask(formData: FormData) {
  const { supabase, bandId, user } = await requireBand();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const assignee_id = String(formData.get("assignee_id") ?? "") || null;
  const due_date = String(formData.get("due_date") ?? "") || null;
  if (!title) return;

  await supabase.from("bm_tasks").insert({
    band_id: bandId,
    title,
    description,
    assignee_id,
    due_date,
    created_by: user.id,
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function updateTaskStatus(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "todo");
  if (!id) return;
  await supabase
    .from("bm_tasks")
    .update({ status })
    .eq("id", id)
    .eq("band_id", bandId);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function deleteTask(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_tasks").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}
