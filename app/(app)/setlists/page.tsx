import Link from "next/link";
import { requireBand } from "@/lib/band";
import { formatDate } from "@/lib/format";
import { createSong, deleteSong, createSetlist, deleteSetlist } from "./actions";

function fmtDuration(s: number | null): string {
  if (!s) return "—";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default async function SetlistsPage() {
  const { supabase, bandId } = await requireBand();

  const [songsRes, setlistsRes, eventsRes] = await Promise.all([
    supabase
      .from("bm_songs")
      .select("id, title, artist, duration_seconds, song_key, bpm")
      .eq("band_id", bandId)
      .order("title"),
    supabase
      .from("bm_setlists")
      .select("id, name, event_id, created_at, bm_events(title, starts_at)")
      .eq("band_id", bandId)
      .order("created_at", { ascending: false }),
    supabase
      .from("bm_events")
      .select("id, title, starts_at")
      .eq("band_id", bandId)
      .order("starts_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold">セットリスト</h2>
        </div>

        <details className="card mb-2">
          <summary className="cursor-pointer text-sm">＋ セットリストを作成</summary>
          <form action={createSetlist} className="space-y-3 mt-3">
            <div>
              <label className="label">名前</label>
              <input name="name" required className="input" placeholder="例: 秋のワンマン" />
            </div>
            <div>
              <label className="label">紐付けるライブ（任意）</label>
              <select name="event_id" className="select" defaultValue="">
                <option value="">（紐付けなし）</option>
                {eventsRes.data?.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} ({formatDate(e.starts_at)})
                  </option>
                ))}
              </select>
            </div>
            <button className="btn">作成</button>
          </form>
        </details>

        {setlistsRes.data && setlistsRes.data.length > 0 ? (
          <ul className="space-y-2">
            {setlistsRes.data.map((s) => {
              const ev = (s as unknown as { bm_events: { title: string; starts_at: string } | null }).bm_events;
              return (
                <li key={s.id} className="card flex items-center justify-between">
                  <Link href={`/setlists/${s.id}`} className="min-w-0 flex-1">
                    <div className="font-medium">{s.name}</div>
                    {ev && (
                      <div className="text-xs text-muted">
                        🎤 {ev.title} ・ {formatDate(ev.starts_at)}
                      </div>
                    )}
                  </Link>
                  <form action={deleteSetlist}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="btn-ghost text-xs">×</button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="card text-sm text-muted">セットリストはまだありません</p>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-2">楽曲ライブラリ</h2>

        <details className="card mb-2">
          <summary className="cursor-pointer text-sm">＋ 曲を追加</summary>
          <form action={createSong} className="grid grid-cols-2 gap-2 mt-3">
            <div className="col-span-2">
              <label className="label">タイトル</label>
              <input name="title" required className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">アーティスト（任意）</label>
              <input name="artist" className="input" />
            </div>
            <div>
              <label className="label">尺（秒）</label>
              <input name="duration_seconds" type="number" min="0" className="input" />
            </div>
            <div>
              <label className="label">キー</label>
              <input name="song_key" className="input" placeholder="C / Am" />
            </div>
            <div>
              <label className="label">BPM</label>
              <input name="bpm" type="number" min="0" className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">メモ</label>
              <textarea name="notes" className="textarea" rows={2} />
            </div>
            <div className="col-span-2">
              <button className="btn">追加</button>
            </div>
          </form>
        </details>

        {songsRes.data && songsRes.data.length > 0 ? (
          <ul className="space-y-2">
            {songsRes.data.map((s) => (
              <li key={s.id} className="card flex items-center justify-between">
                <div className="min-w-0">
                  <div className="font-medium truncate">{s.title}</div>
                  <div className="text-xs text-muted truncate">
                    {s.artist ?? ""}
                    {s.song_key ? ` ・ ${s.song_key}` : ""}
                    {s.bpm ? ` ・ ${s.bpm}BPM` : ""}
                    {s.duration_seconds ? ` ・ ${fmtDuration(s.duration_seconds)}` : ""}
                  </div>
                </div>
                <form action={deleteSong}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="btn-ghost text-xs">×</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card text-sm text-muted">曲はまだありません</p>
        )}
      </section>
    </div>
  );
}
