export function formatYen(amount: number | string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(n)) return "¥0";
  return "¥" + n.toLocaleString("ja-JP");
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("ja-JP", {
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("ja-JP", {
    month: "numeric",
    day: "numeric",
    weekday: "short",
  });
}

export const KIND_LABEL: Record<string, string> = {
  rehearsal: "リハ",
  live: "ライブ",
  recording: "録音",
  meeting: "会議",
  other: "その他",
};

export const STATUS_LABEL: Record<string, string> = {
  yes: "出席",
  no: "欠席",
  maybe: "未定",
  pending: "未回答",
};

export const TASK_LABEL: Record<string, string> = {
  todo: "未着手",
  doing: "進行中",
  done: "完了",
};
