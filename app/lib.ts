import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type Tx = {
  id: string;
  amount: number;
  type: "expense" | "income";
  merchant: string;
  category_id: string | null;
  occurred_at: string;
  memo: string | null;
  source: string;
};
export type Cat = { id: string; name: string; color: string | null };
export type YM = { y: number; m: number };
export type Tab = "home" | "tx" | "stats" | "budget" | "settings";
export type TxFilter = "all" | "expense" | "income" | "uncat";
export type DayStat = { day: number; amount: number };
export type CatStat = { key: string; name: string; color: string; sum: number };
export type Group = { key: string; label: string; spend: number; items: Tx[] };
export type Stats = {
  expense: number;
  income: number;
  daily: DayStat[];
  byCategory: CatStat[];
  spentByKey: Record<string, number>;
  isCurrent: boolean;
  todayDay: number;
  daysInMonth: number;
  uncatCount: number;
};

export const TX_COLUMNS = "id, amount, type, merchant, category_id, occurred_at, memo, source";
export const UNKNOWN = "확인 필요";

export const EMPTY_STATS: Stats = {
  expense: 0,
  income: 0,
  daily: [],
  byCategory: [],
  spentByKey: {},
  isCurrent: false,
  todayDay: 0,
  daysInMonth: 30,
  uncatCount: 0,
};

export const PALETTE = [
  "#f97316", "#a16207", "#22c55e", "#3b82f6", "#ec4899",
  "#14b8a6", "#ef4444", "#8b5cf6", "#6366f1", "#9ca3af",
];

const EMOJI: Record<string, string> = {
  식비: "🍚", 카페: "☕", 편의점: "🏪", 교통: "🚇", 쇼핑: "🛍️",
  생활: "🏠", 의료: "💊", "문화/여가": "🎬", 구독: "📺", 기타: "✨",
};
export const emojiOf = (name?: string) => (name && EMOJI[name]) || "💳";

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
export const short = (n: number) =>
  n >= 10000
    ? `${(Math.round(n / 1000) / 10).toLocaleString("ko-KR")}만`
    : n.toLocaleString("ko-KR");
export const pad = (n: number) => String(n).padStart(2, "0");

// http://192.168.x.x 처럼 보안 연결이 아닌 곳에서는 crypto.randomUUID가 없어서 직접 만듦
export function uuid(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function toLocalInput(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function computeStats(txs: Tx[], ym: YM, catMap: Map<string, Cat>): Stats {
  const today = new Date();
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const daily: DayStat[] = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    amount: 0,
  }));
  const sums = new Map<string, number>();
  let expense = 0;
  let income = 0;
  let uncatCount = 0;

  for (const t of txs) {
    if (t.type === "income") {
      income += t.amount;
      continue;
    }
    expense += t.amount;
    daily[new Date(t.occurred_at).getDate() - 1].amount += t.amount;
    const k = t.category_id ?? "none";
    sums.set(k, (sums.get(k) ?? 0) + t.amount);
    if (!t.category_id) uncatCount++;
  }

  const byCategory: CatStat[] = [...sums.entries()]
    .map(([key, sum]) => {
      const c = key === "none" ? null : catMap.get(key);
      return { key, name: c?.name ?? "미분류", color: c?.color ?? "#9ca3af", sum };
    })
    .sort((a, b) => b.sum - a.sum);

  return {
    expense,
    income,
    daily,
    byCategory,
    spentByKey: Object.fromEntries(sums),
    isCurrent: ym.y === today.getFullYear() && ym.m === today.getMonth(),
    todayDay: today.getDate(),
    daysInMonth,
    uncatCount,
  };
}

// 최신순으로 정렬된 목록을 날짜별로 묶음
export function groupTxs(list: Tx[]): Group[] {
  const now = new Date();
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const out: Group[] = [];
  for (const t of list) {
    const d = new Date(t.occurred_at);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      const diff = Math.round(
        (t0 - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000
      );
      const label =
        diff === 0
          ? "오늘"
          : diff === 1
            ? "어제"
            : d.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" });
      g = { key, label, spend: 0, items: [] };
      out.push(g);
    }
    g.items.push(t);
    if (t.type === "expense") g.spend += t.amount;
  }
  return out;
}

// 카테고리를 지정하면 규칙으로 저장하고, 같은 가맹점의 미분류 내역도 채움
export async function learnRule(merchant: string, categoryId: string) {
  if (!merchant || merchant === UNKNOWN) return;
  const { error } = await supabase
    .from("category_rules")
    .upsert({ keyword: merchant, category_id: categoryId }, { onConflict: "user_id,keyword" });
  if (error) console.error("규칙 저장 오류:", error);
  const { error: e2 } = await supabase
    .from("transactions")
    .update({ category_id: categoryId })
    .eq("merchant", merchant)
    .is("category_id", null)
    .is("deleted_at", null);
  if (e2) console.error("일괄 분류 오류:", e2);
}