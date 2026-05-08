import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { onboardAction } from "./actions";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("bm_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  const { data: memberships } = await supabase
    .from("bm_memberships")
    .select("band_id")
    .eq("user_id", user.id);

  if (profile && memberships && memberships.length > 0) redirect("/dashboard");

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="card w-full max-w-md">
        <h1 className="text-xl font-semibold mb-1">はじめに</h1>
        <p className="text-muted text-sm mb-6">
          プロフィールとバンドを作成します。すでに招待リンクをお持ちの場合は、リンクから開いてください。
        </p>
        <form action={onboardAction} className="space-y-3">
          <div>
            <label className="label">あなたの名前</label>
            <input name="display_name" required className="input" placeholder="例: 太郎" />
          </div>
          <div>
            <label className="label">担当楽器（任意）</label>
            <input name="instrument" className="input" placeholder="例: ギター" />
          </div>
          <div className="border-t border-border pt-3">
            <label className="label">バンド名</label>
            <input name="band_name" required className="input" placeholder="例: The Lemons" />
          </div>
          <button className="btn w-full">作成してはじめる</button>
        </form>
      </div>
    </main>
  );
}
