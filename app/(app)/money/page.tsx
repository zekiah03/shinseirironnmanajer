import { requireBand, getBandMembers } from "@/lib/band";
import { formatYen } from "@/lib/format";
import { createTransaction, deleteTransaction } from "./actions";

type Tx = {
  id: string;
  occurred_on: string;
  kind: "income" | "expense";
  category: string | null;
  description: string | null;
  amount: number | string;
  paid_by: string | null;
  split_among: string[];
  created_by: string | null;
};

function calcBalances(txs: Tx[], memberIds: string[]) {
  // Equal split, no minor-unit rounding nuance — fine for ¥-level band accounting.
  const bal = new Map<string, number>(memberIds.map((id) => [id, 0]));
  for (const tx of txs) {
    const amt = Number(tx.amount);
    const involved = tx.split_among && tx.split_among.length > 0
      ? tx.split_among
      : memberIds;
    if (involved.length === 0) continue;
    const share = amt / involved.length;

    if (tx.kind === "expense") {
      // Person who paid is owed by everyone in split (incl. themselves' share is netted).
      if (tx.paid_by) {
        bal.set(tx.paid_by, (bal.get(tx.paid_by) ?? 0) + amt);
      }
      for (const uid of involved) {
        bal.set(uid, (bal.get(uid) ?? 0) - share);
      }
    } else {
      // income: who collected it owes the band fund; everyone gets their share.
      if (tx.paid_by) {
        bal.set(tx.paid_by, (bal.get(tx.paid_by) ?? 0) - amt);
      }
      for (const uid of involved) {
        bal.set(uid, (bal.get(uid) ?? 0) + share);
      }
    }
  }
  return bal;
}

export default async function MoneyPage() {
  const { supabase, bandId } = await requireBand();
  const members = await getBandMembers(bandId);

  const { data: txs } = await supabase
    .from("bm_transactions")
    .select("*")
    .eq("band_id", bandId)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  const all = (txs ?? []) as Tx[];
  const totals = all.reduce(
    (acc, t) => {
      const a = Number(t.amount);
      if (t.kind === "income") acc.income += a;
      else acc.expense += a;
      return acc;
    },
    { income: 0, expense: 0 },
  );
  const balance = totals.income - totals.expense;
  const balances = calcBalances(all, members.map((m) => m.user_id));
  const nameOf = new Map(members.map((m) => [m.user_id, m.display_name]));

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

      <details className="card">
        <summary className="cursor-pointer font-semibold">＋ 取引を追加</summary>
        <form action={createTransaction} className="space-y-3 mt-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">種類</label>
              <select name="kind" className="select" defaultValue="expense">
                <option value="expense">支出</option>
                <option value="income">収入</option>
              </select>
            </div>
            <div>
              <label className="label">日付</label>
              <input
                name="occurred_on"
                type="date"
                required
                className="input"
                defaultValue={new Date().toISOString().slice(0, 10)}
              />
            </div>
            <div className="col-span-2">
              <label className="label">内容</label>
              <input name="description" className="input" placeholder="例: スタジオ代" />
            </div>
            <div>
              <label className="label">カテゴリ</label>
              <input name="category" className="input" placeholder="例: スタジオ / 機材" />
            </div>
            <div>
              <label className="label">金額（円）</label>
              <input
                name="amount"
                type="number"
                step="1"
                min="0"
                required
                className="input"
                inputMode="numeric"
              />
            </div>
            <div className="col-span-2">
              <label className="label">立替・受領者</label>
              <select name="paid_by" className="select" defaultValue="">
                <option value="">（バンド共同口座）</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">割り勘対象（未選択＝全員）</label>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <label key={m.user_id} className="pill cursor-pointer">
                    <input
                      type="checkbox"
                      name="split_among"
                      value={m.user_id}
                      className="accent-accent"
                    />
                    {m.display_name}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <button className="btn">追加</button>
        </form>
      </details>

      <section className="card">
        <h2 className="font-semibold mb-2">メンバーごとの精算状況</h2>
        <p className="text-xs text-muted mb-3">
          プラス：受け取る側 / マイナス：払う側
        </p>
        <ul className="divide-y divide-border">
          {members.map((m) => {
            const b = balances.get(m.user_id) ?? 0;
            return (
              <li key={m.user_id} className="py-2 flex items-center justify-between">
                <span className="text-sm">{m.display_name}</span>
                <span
                  className={`font-mono text-sm ${
                    b > 0 ? "text-emerald-400" : b < 0 ? "text-red-400" : "text-muted"
                  }`}
                >
                  {b > 0 ? "+" : ""}
                  {formatYen(Math.round(b))}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold mb-2">取引履歴</h2>
        {all.length === 0 ? (
          <p className="card text-sm text-muted">取引はまだありません</p>
        ) : (
          <ul className="space-y-2">
            {all.map((t) => (
              <li key={t.id} className="card flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`badge ${
                        t.kind === "income"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-red-500/20 text-red-300"
                      }`}
                    >
                      {t.kind === "income" ? "収入" : "支出"}
                    </span>
                    <span className="font-medium truncate">
                      {t.description ?? "(無題)"}
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    {t.occurred_on}
                    {t.category ? ` ・ ${t.category}` : ""}
                    {t.paid_by ? ` ・ ${nameOf.get(t.paid_by) ?? "?"}` : " ・ バンド口座"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono">
                    {t.kind === "income" ? "+" : "-"}
                    {formatYen(t.amount)}
                  </span>
                  <form action={deleteTransaction}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="btn-ghost text-xs">×</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
