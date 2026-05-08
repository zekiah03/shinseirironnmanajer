import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBand, getBandMembers } from "@/lib/band";
import { formatDateTime, KIND_LABEL, STATUS_LABEL } from "@/lib/format";
import { setAttendance, deleteEvent } from "../actions";

export default async function EventDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, bandId, user, role } = await requireBand();

  const { data: event } = await supabase
    .from("bm_events")
    .select("*")
    .eq("id", id)
    .eq("band_id", bandId)
    .maybeSingle();
  if (!event) notFound();

  const members = await getBandMembers(bandId);
  const { data: attendance } = await supabase
    .from("bm_attendance")
    .select("user_id, status, note")
    .eq("event_id", id);

  const myAtt = attendance?.find((a) => a.user_id === user.id);

  const attMap = new Map((attendance ?? []).map((a) => [a.user_id, a]));

  return (
    <div className="space-y-4">
      <Link href="/schedule" className="text-sm text-muted">
        ← 一覧へ
      </Link>

      <div className="card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="badge bg-accent/20 text-accent">
              {KIND_LABEL[event.kind] ?? event.kind}
            </span>
            <h1 className="text-xl font-semibold mt-1">{event.title}</h1>
            <div className="text-sm text-muted mt-1">
              {formatDateTime(event.starts_at)}
              {event.ends_at ? ` 〜 ${formatDateTime(event.ends_at)}` : ""}
            </div>
            {event.location && (
              <div className="text-sm mt-1">📍 {event.location}</div>
            )}
            {event.notes && (
              <p className="text-sm mt-2 whitespace-pre-wrap text-muted">{event.notes}</p>
            )}
          </div>
          {role === "admin" && (
            <form action={deleteEvent}>
              <input type="hidden" name="id" value={event.id} />
              <button className="btn-danger" formNoValidate>
                削除
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-3">あなたの出欠</h2>
        <form action={setAttendance} className="space-y-2">
          <input type="hidden" name="event_id" value={event.id} />
          <div className="grid grid-cols-3 gap-2">
            {(["yes", "maybe", "no"] as const).map((s) => (
              <button
                key={s}
                name="status"
                value={s}
                className={`btn-ghost ${
                  myAtt?.status === s ? "border-accent text-accent" : ""
                }`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <input
            name="note"
            className="input"
            placeholder="ひとこと（遅刻します等）"
            defaultValue={myAtt?.note ?? ""}
          />
          <p className="text-xs text-muted">ボタンを押すと保存されます</p>
        </form>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-3">メンバーの回答</h2>
        <ul className="divide-y divide-border">
          {members.map((m) => {
            const a = attMap.get(m.user_id);
            const status = a?.status ?? "pending";
            return (
              <li key={m.user_id} className="py-2 flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">{m.display_name}</div>
                  {m.instrument && (
                    <div className="text-xs text-muted">{m.instrument}</div>
                  )}
                  {a?.note && <div className="text-xs text-muted mt-0.5">「{a.note}」</div>}
                </div>
                <span
                  className={`badge ${
                    status === "yes"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : status === "no"
                      ? "bg-red-500/20 text-red-300"
                      : status === "maybe"
                      ? "bg-yellow-500/20 text-yellow-300"
                      : "bg-white/5 text-muted"
                  }`}
                >
                  {STATUS_LABEL[status]}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
