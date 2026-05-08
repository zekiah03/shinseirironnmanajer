import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { acceptInviteAction } from "./actions";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("bm_invitations")
    .select("id, email, accepted_at, band_id, bm_bands(name)")
    .eq("token", token)
    .maybeSingle();

  if (!invite) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="card max-w-sm w-full">
          <h1 className="text-lg font-semibold mb-2">招待リンクが無効です</h1>
          <p className="text-muted text-sm">リンクをご確認ください。</p>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const band = (invite as unknown as { bm_bands: { name: string } | null }).bm_bands;

  if (!user) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="card max-w-sm w-full">
          <h1 className="text-lg font-semibold mb-1">{band?.name} への招待</h1>
          <p className="text-muted text-sm mb-4">
            続けるにはログインしてください。招待されたメールアドレス（{invite.email}）で受信できるアドレスを使ってください。
          </p>
          <Link
            className="btn w-full"
            href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
          >
            ログインへ
          </Link>
        </div>
      </main>
    );
  }

  if (invite.accepted_at) redirect("/dashboard");

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="card max-w-sm w-full">
        <h1 className="text-lg font-semibold mb-1">{band?.name} への招待</h1>
        <p className="text-muted text-sm mb-4">参加すると、このバンドのスケジュールやお金管理を共有します。</p>
        <form action={acceptInviteAction} className="space-y-3">
          <input type="hidden" name="token" value={token} />
          <div>
            <label className="label">あなたの名前</label>
            <input name="display_name" required className="input" placeholder="例: 太郎" />
          </div>
          <div>
            <label className="label">担当楽器（任意）</label>
            <input name="instrument" className="input" placeholder="例: ベース" />
          </div>
          <button className="btn w-full">参加する</button>
        </form>
      </div>
    </main>
  );
}
