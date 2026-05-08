"use server";

import { revalidatePath } from "next/cache";
import { requireBand } from "@/lib/band";

export async function createTransaction(formData: FormData) {
  const { supabase, bandId, user } = await requireBand();

  const kind = String(formData.get("kind") ?? "expense");
  const occurred_on = String(formData.get("occurred_on") ?? "");
  const category = String(formData.get("category") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const amount = Number(formData.get("amount") ?? 0);
  const paid_by = String(formData.get("paid_by") ?? "") || null;
  const split_among = formData.getAll("split_among").map(String);

  if (!occurred_on || !Number.isFinite(amount) || amount < 0) return;

  await supabase.from("bm_transactions").insert({
    band_id: bandId,
    occurred_on,
    kind,
    category,
    description,
    amount,
    paid_by,
    split_among,
    created_by: user.id,
  });
  revalidatePath("/money");
  revalidatePath("/dashboard");
}

export async function deleteTransaction(formData: FormData) {
  const { supabase, bandId } = await requireBand();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("bm_transactions").delete().eq("id", id).eq("band_id", bandId);
  revalidatePath("/money");
  revalidatePath("/dashboard");
}
