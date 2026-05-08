import Link from "next/link";
import { requireBand } from "@/lib/band";
import { formatDateTime, formatYen, KIND_LABEL, TASK_LABEL } from "@/lib/format";

export default async function Dashboard() {
  const { supabase, bandId, user } = await requireBand();
  const now = new Date().toISOString();

  const [eventsRes, tasksRes, txRes, attRes] = await Promise.all([
    supabase
      .from("bm_events")
      .select("id, title, kind, starts_at, location")
      .eq("band_id", bandId)
      .gte("starts_at", now)
      .order("starts_at")
      .limit(3),
    supabase
      .from("bm_tasks")
      .select("id, title, status, due_date")
      .eq("band_id", bandId)
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(5),
    supabase
      .from("bm_transactions")
      .select("kind, amount")
      .eq("band_id", bandId),
    supabase
      .from("bm_attendance")
      .select("event_id, status")
      .eq("user_id", user.id),
  ]);

  const totals = (txRes.data ?? []).reduce(
    (acc, t) => {
      const a = Number(t.amount);
      if (t.kind === "income") acc.income += a;
      else acc.expense += a;
      return acc;
    },
    { income: 0, expense: 0 },
  );
  const balance = totals.income - totals.expense;
  const myAtt = new Map((attRes.data ?? []).map((a) => [a.event_id, a.status]));

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-3 gap-2">
        <div className="card">
          <div className="text-xs text-muted">残高</div>
          <div className={`text-lg font-semibold ${balance < 0 ? "text-red-400" : ""}`}>
            {formatYen(balance)}
          </div>
        </div>
        <div className="card">
          <div className="text-xs text-muted">収入</div>
          <div className="text-lg font-semibold text-emerald-400">
            {formatYen(totals.income)}
          </div>
        </div>
        <div className="card">
          <div className="text-xs text-muted">支出</div>
          <div className="text-lg font-semibold text-red-400">
            {formatYen(totals.expense)}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">次の予定</h2>
          <Link href="/schedule" className="text-xs text-muted hover:text-white">
            すべて →
          </Link>
        </div>
        {eventsRes.data && eventsRes.data.length > 0 ? (
          <ul className="space-y-2">
            {eventsRes.data.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-3 border border-border rounded-xl px-3 py-2"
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
                <Link href={`/schedule/${e.id}`} className="text-xs text-muted">
                  {myAtt.get(e.id) === "yes"
                    ? "✓出席"
                    : myAtt.get(e.id) === "no"
                    ? "欠席"
                    : myAtt.get(e.id) === "maybe"
                    ? "未定"
                    : "未回答"}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">予定はまだありません</p>
        )}
      </section>

      <section className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">タスク</h2>
          <Link href="/tasks" className="text-xs text-muted hover:text-white">
            すべて →
          </Link>
        </div>
        {tasksRes.data && tasksRes.data.length > 0 ? (
          <ul className="space-y-2">
            {tasksRes.data.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 border border-border rounded-xl px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-xs text-muted">
                    {TASK_LABEL[t.status]}
                    {t.due_date ? ` ・ 〆 ${t.due_date}` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">未完了タスクはありません 🎉</p>
        )}
      </section>
    </div>
  );
}
