import { headers } from "next/headers";
import { requireBand, getBandMembers } from "@/lib/band";
import { createInvite, revokeInvite, removeMember } from "./actions";

export default async function MembersPage() {
  const { supabase, bandId, role, user } = await requireBand();
  const members = await getBandMembers(bandId);

  const { data: invites } = await supabase
    .from("bm_invitations")
    .select("id, email, token, accepted_at, role, created_at")
    .eq("band_id", bandId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${host}`;

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="font-semibold mb-3">メンバー</h2>
        <ul className="divide-y divide-border">
          {members.map((m) => (
            <li key={m.user_id} className="py-2 flex items-center justify-between">
              <div>
                <div className="font-medium text-sm">
                  {m.display_name}
                  {m.user_id === user.id && (
                    <span className="text-muted text-xs"> (あなた)</span>
                  )}
                </div>
                <div className="text-xs text-muted">
                  {m.instrument ?? "—"} ・ {m.role === "admin" ? "管理者" : "メンバー"}
                </div>
              </div>
              {role === "admin" && m.user_id !== user.id && (
                <form action={removeMember}>
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <button className="btn-ghost text-xs">外す</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {role === "admin" && (
        <section className="card">
          <h2 className="font-semibold mb-3">メンバーを招待</h2>
          <form action={createInvite} className="flex gap-2">
            <input
              name="email"
              type="email"
              required
              className="input"
              placeholder="email@example.com"
            />
            <button className="btn">招待リンク発行</button>
          </form>
          {invites && invites.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs uppercase text-muted mb-2">未受諾の招待</h3>
              <ul className="space-y-2">
                {invites.map((inv) => {
                  const url = `${origin}/invite/${inv.token}`;
                  return (
                    <li
                      key={inv.id}
                      className="border border-border rounded-xl p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm">{inv.email}</span>
                        <form action={revokeInvite}>
                          <input type="hidden" name="id" value={inv.id} />
                          <button className="btn-ghost text-xs">取消</button>
                        </form>
                      </div>
                      <code className="block text-xs text-muted break-all">{url}</code>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted mt-3">
                招待URLを相手に送信してください。
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
