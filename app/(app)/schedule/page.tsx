import Link from "next/link";
import { requireBand, getBandMembers } from "@/lib/band";
import { formatDateTime, KIND_LABEL } from "@/lib/format";
import { createEvent } from "./actions";

export default async function SchedulePage() {
  const { supabase, bandId } = await requireBand();
  const members = await getBandMembers(bandId);
  const now = new Date().toISOString();

  const { data: upcoming } = await supabase
    .from("bm_events")
    .select("id, title, kind, starts_at, ends_at, location")
    .eq("band_id", bandId)
    .gte("starts_at", now)
    .order("starts_at");

  const { data: past } = await supabase
    .from("bm_events")
    .select("id, title, kind, starts_at, location")
    .eq("band_id", bandId)
    .lt("starts_at", now)
    .order("starts_at", { ascending: false })
    .limit(10);

  const { data: attendance } = await supabase
    .from("bm_attendance")
    .select("event_id, user_id, status");

  const summary = new Map<string, Record<string, number>>();
  for (const a of attendance ?? []) {
    const m = summary.get(a.event_id) ?? { yes: 0, no: 0, maybe: 0, pending: 0 };
    m[a.status] = (m[a.status] ?? 0) + 1;
    summary.set(a.event_id, m);
  }

  return (
    <div className="space-y-4">
      <details className="card">
        <summary className="cursor-pointer font-semibold">＋ 予定を追加</summary>
        <form action={createEvent} className="space-y-3 mt-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <label className="label">タイトル</label>
              <input name="title" required className="input" placeholder="例: スタジオ練" />
            </div>
            <div>
              <label className="label">種類</label>
              <select name="kind" className="select" defaultValue="rehearsal">
                <option value="rehearsal">リハ</option>
                <option value="live">ライブ</option>
                <option value="recording">録音</option>
                <option value="meeting">会議</option>
                <option value="other">その他</option>
              </select>
            </div>
            <div>
              <label className="label">場所</label>
              <input name="location" className="input" placeholder="例: ◯◯スタジオ" />
            </div>
            <div>
              <label className="label">開始</label>
              <input name="starts_at" type="datetime-local" required className="input" />
            </div>
            <div>
              <label className="label">終了（任意）</label>
              <input name="ends_at" type="datetime-local" className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">メモ</label>
              <textarea name="notes" className="textarea" rows={2} />
            </div>
          </div>
          <button className="btn">追加</button>
        </form>
      </details>

      <section>
        <h2 className="font-semibold mb-2">これからの予定</h2>
        {upcoming && upcoming.length > 0 ? (
          <ul className="space-y-2">
            {upcoming.map((e) => {
              const s = summary.get(e.id) ?? {};
              return (
                <li key={e.id}>
                  <Link
                    href={`/schedule/${e.id}`}
                    className="card flex items-center justify-between hover:border-accent transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="badge bg-accent/20 text-accent">
                          {KIND_LABEL[e.kind] ?? e.kind}
                        </span>
                        <span className="font-medium truncate">{e.title}</span>
                      </div>
                      <div className="text-xs text-muted truncate">
                        {formatDateTime(e.starts_at)}
                        {e.location ? ` ・ ${e.location}` : ""}
                      </div>
                    </div>
                    <div className="text-xs text-muted whitespace-nowrap">
                      <span className="text-emerald-400">{s.yes ?? 0}</span> /{" "}
                      <span>{members.length}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="card text-sm text-muted">予定はまだありません</p>
        )}
      </section>

      {past && past.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2 text-muted">過去の予定</h2>
          <ul className="space-y-2">
            {past.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/schedule/${e.id}`}
                  className="card flex items-center justify-between opacity-70 hover:opacity-100"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="badge bg-white/5 text-muted">
                        {KIND_LABEL[e.kind] ?? e.kind}
                      </span>
                      <span className="truncate">{e.title}</span>
                    </div>
                    <div className="text-xs text-muted truncate">
                      {formatDateTime(e.starts_at)}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
