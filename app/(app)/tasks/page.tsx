import { requireBand, getBandMembers } from "@/lib/band";
import { TASK_LABEL } from "@/lib/format";
import { createTask, updateTaskStatus, deleteTask } from "./actions";

const COLS: Array<{ key: "todo" | "doing" | "done"; label: string }> = [
  { key: "todo", label: "未着手" },
  { key: "doing", label: "進行中" },
  { key: "done", label: "完了" },
];

export default async function TasksPage() {
  const { supabase, bandId } = await requireBand();
  const members = await getBandMembers(bandId);

  const { data: tasks } = await supabase
    .from("bm_tasks")
    .select("id, title, description, assignee_id, due_date, status, created_at")
    .eq("band_id", bandId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  const nameOf = new Map(members.map((m) => [m.user_id, m.display_name]));
  const grouped: Record<string, NonNullable<typeof tasks>> = { todo: [], doing: [], done: [] };
  for (const t of tasks ?? []) grouped[t.status]?.push(t);

  return (
    <div className="space-y-4">
      <details className="card">
        <summary className="cursor-pointer font-semibold">＋ タスクを追加</summary>
        <form action={createTask} className="space-y-3 mt-3">
          <div>
            <label className="label">タイトル</label>
            <input name="title" required className="input" placeholder="例: チラシのデザイン" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">担当</label>
              <select name="assignee_id" className="select" defaultValue="">
                <option value="">（未割り当て）</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">期限</label>
              <input name="due_date" type="date" className="input" />
            </div>
          </div>
          <div>
            <label className="label">詳細（任意）</label>
            <textarea name="description" className="textarea" rows={2} />
          </div>
          <button className="btn">追加</button>
        </form>
      </details>

      {COLS.map((col) => (
        <section key={col.key}>
          <h2 className="font-semibold mb-2 flex items-center gap-2">
            {col.label}
            <span className="text-xs text-muted">({grouped[col.key].length})</span>
          </h2>
          {grouped[col.key].length === 0 ? (
            <p className="card text-sm text-muted">なし</p>
          ) : (
            <ul className="space-y-2">
              {grouped[col.key].map((t) => (
                <li key={t.id} className="card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium">{t.title}</div>
                      {t.description && (
                        <p className="text-xs text-muted mt-1 whitespace-pre-wrap">
                          {t.description}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 mt-2 text-xs text-muted">
                        {t.assignee_id && (
                          <span className="pill">
                            👤 {nameOf.get(t.assignee_id) ?? "?"}
                          </span>
                        )}
                        {t.due_date && <span className="pill">📅 {t.due_date}</span>}
                        <span className="pill">{TASK_LABEL[t.status]}</span>
                      </div>
                    </div>
                    <form action={deleteTask}>
                      <input type="hidden" name="id" value={t.id} />
                      <button className="btn-ghost text-xs">×</button>
                    </form>
                  </div>
                  <form action={updateTaskStatus} className="mt-3 grid grid-cols-3 gap-1">
                    <input type="hidden" name="id" value={t.id} />
                    {(["todo", "doing", "done"] as const).map((s) => (
                      <button
                        key={s}
                        name="status"
                        value={s}
                        className={`btn-ghost text-xs ${
                          t.status === s ? "border-accent text-accent" : ""
                        }`}
                      >
                        {TASK_LABEL[s]}
                      </button>
                    ))}
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
