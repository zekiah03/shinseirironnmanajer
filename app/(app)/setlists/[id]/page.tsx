import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBand } from "@/lib/band";
import {
  addSongToSetlist,
  removeSongFromSetlist,
  moveSong,
} from "../actions";

function fmtDuration(s: number | null): string {
  if (!s) return "—";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default async function SetlistDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, bandId } = await requireBand();

  const { data: setlist } = await supabase
    .from("bm_setlists")
    .select("id, name, notes, event_id")
    .eq("id", id)
    .eq("band_id", bandId)
    .maybeSingle();
  if (!setlist) notFound();

  const [itemsRes, songsRes] = await Promise.all([
    supabase
      .from("bm_setlist_songs")
      .select("id, position, bm_songs(id, title, artist, duration_seconds, song_key, bpm)")
      .eq("setlist_id", id)
      .order("position"),
    supabase
      .from("bm_songs")
      .select("id, title, artist")
      .eq("band_id", bandId)
      .order("title"),
  ]);

  const items =
    itemsRes.data?.map((i) => ({
      id: i.id as string,
      position: i.position as number,
      song: (i as unknown as { bm_songs: unknown }).bm_songs as {
        id: string;
        title: string;
        artist: string | null;
        duration_seconds: number | null;
        song_key: string | null;
        bpm: number | null;
      } | null,
    })) ?? [];

  const totalSec = items.reduce((s, i) => s + (i.song?.duration_seconds ?? 0), 0);
  const totalMin = Math.round(totalSec / 60);

  return (
    <div className="space-y-4">
      <Link href="/setlists" className="text-sm text-muted">
        ← 一覧へ
      </Link>

      <div className="card">
        <h1 className="text-xl font-semibold">{setlist.name}</h1>
        <p className="text-xs text-muted mt-1">
          {items.length}曲 ・ 合計 約{totalMin}分
        </p>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-2">曲を追加</h2>
        <form action={addSongToSetlist} className="flex gap-2">
          <input type="hidden" name="setlist_id" value={setlist.id} />
          <select name="song_id" required className="select flex-1" defaultValue="">
            <option value="" disabled>
              選択...
            </option>
            {songsRes.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
                {s.artist ? ` / ${s.artist}` : ""}
              </option>
            ))}
          </select>
          <button className="btn">追加</button>
        </form>
      </div>

      <ol className="space-y-2 list-none">
        {items.map((i, idx) => (
          <li key={i.id} className="card flex items-center gap-3">
            <span className="text-muted w-6 text-right">{idx + 1}.</span>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{i.song?.title ?? "(削除済み)"}</div>
              <div className="text-xs text-muted truncate">
                {i.song?.artist ?? ""}
                {i.song?.song_key ? ` ・ ${i.song.song_key}` : ""}
                {i.song?.bpm ? ` ・ ${i.song.bpm}BPM` : ""}
                {i.song?.duration_seconds
                  ? ` ・ ${fmtDuration(i.song.duration_seconds)}`
                  : ""}
              </div>
            </div>
            <div className="flex gap-1">
              <form action={moveSong}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="setlist_id" value={setlist.id} />
                <input type="hidden" name="dir" value="up" />
                <button className="btn-ghost text-xs" disabled={idx === 0}>↑</button>
              </form>
              <form action={moveSong}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="setlist_id" value={setlist.id} />
                <input type="hidden" name="dir" value="down" />
                <button className="btn-ghost text-xs" disabled={idx === items.length - 1}>
                  ↓
                </button>
              </form>
              <form action={removeSongFromSetlist}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="setlist_id" value={setlist.id} />
                <button className="btn-ghost text-xs">×</button>
              </form>
            </div>
          </li>
        ))}
        {items.length === 0 && (
          <li className="card text-sm text-muted">まだ曲が追加されていません</li>
        )}
      </ol>
    </div>
  );
}
