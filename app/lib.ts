import { createClient } from "@supabase/supabase-js";
import { dayIndex, periodDays, periodOf, periodStart, sameYM } from "./period";
import type { YM } from "./period";

export type { YM } from "./period";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type Tx = {
  id: string;
  amount: number;
  type: "expense" | "income" | "transfer";
  merchant: string;
  category_id: string | null;
  occurred_at: string;
  memo: string | null;
  source: string;
  tags?: string[] | null;
  card_name?: string | null;
  payment_method_id?: string | null;
  member_id?: string | null;
};
export type Cat = {
  id: string;
  name: string;
  color: string | null;
  kind?: "expense" | "income";
  emoji?: string | null;
  sort_order?: number;
};
export type TxFilter = "all" | "expense" | "income" | "uncat" | "transfer";
export type Tab = "home" | "tx" | "stats" | "budget" | "assets" | "settings";
export type DayStat = { idx: number; day: number; amount: number; date?: number };
export type CatStat = { key: string; name: string; color: string; sum: number };
export type Group = { key: string; label: string; spend: number; items: Tx[] };
export type Stats = {
  expense: number;
  income: number;
  daily: DayStat[];
  byCategory: CatStat[];
  spentByKey: Record<string, number>;
  isCurrent: boolean;
  todayDay: number; // 이번 기간이 시작된 지 며칠째인지 (지난 기간이면 전체 일수)
  daysInMonth: number; // 기간의 전체 일수
  uncatCount: number;
  todaySpent: number;
};

export const TX_COLUMNS =
  "id, amount, type, merchant, category_id, occurred_at, memo, source, tags, card_name, payment_method_id, member_id";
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
  todaySpent: 0,
};

export const PALETTE = [
  "#f97316", "#a16207", "#22c55e", "#3b82f6", "#ec4899",
  "#14b8a6", "#ef4444", "#8b5cf6", "#6366f1", "#9ca3af",
];

const EMOJI: Record<string, string> = {
  식비: "🍚", 카페: "☕", 편의점: "🏪", 교통: "🚇", 쇼핑: "🛍️",
  생활: "🏠", 의료: "💊", "문화/여가": "🎬", 구독: "📺", 기타: "✨",
  월급: "💼", 용돈: "🎁", 부수입: "💵", 이자: "🏦", 기타수입: "🪙",
};
// 사용자가 고른 이모지가 있으면 우선 사용
const EMOJI_USER: Record<string, string> = {};
export function setEmojiMap(list: { name: string; emoji?: string | null }[]) {
  for (const k of Object.keys(EMOJI_USER)) delete EMOJI_USER[k];
  for (const c of list) if (c.emoji) EMOJI_USER[c.name] = c.emoji;
}
export const builtinEmoji = (name?: string) => (name && EMOJI[name]) || "💳";
export const emojiOf = (name?: string) => (name && (EMOJI_USER[name] || EMOJI[name])) || "💳";

// 금액 가리기: 켜 두면 won()과 short()가 숫자를 가린 문자열을 돌려줌
let MASK = false;
export const setMask = (v: boolean) => {
  MASK = v;
};
export const won = (n: number) => (MASK ? "•••••원" : `${n.toLocaleString("ko-KR")}원`);
export const short = (n: number) =>
  MASK
    ? "•••"
    : n >= 10000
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

// 안드로이드 앱이 card_name에 저장한 패키지명을 사람이 읽는 이름으로 바꿈
export const CARD_PREFIXES: [string, string][] = [
  ["com.kbcard", "KB Pay"],
  ["com.kbstar", "KB스타뱅킹"],
  ["com.shcard", "신한카드"],
  ["com.shinhan", "신한 SOL"],
  ["com.kakaobank", "카카오뱅크"],
  ["viva.republica.toss", "토스"],
  ["com.kakaopay", "카카오페이"],
  ["com.naverfin", "네이버페이"],
  ["com.nonghyup", "농협"],
  ["nh.", "농협"],
  ["kr.co.dgb", "iM뱅크"],
  ["com.dgb", "iM뱅크"],
  ["sms:", "문자"],
];

export function cardLabel(name?: string | null): string {
  if (!name) return "직접 입력";
  if (name === "test") return "테스트";
  const hit = CARD_PREFIXES.find(([p]) => name.startsWith(p));
  return hit ? hit[1] : name;
}

// "#여행 #출장, 점심" → ["여행", "출장", "점심"]
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[\s,]+/)) {
    const t = raw.replace(/^#+/, "").trim().slice(0, 20);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

// 서버는 한 번에 1,000건까지만 주기 때문에 나눠서 모두 가져옴
export async function fetchAll<T>(
  run: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: string | null }> {
  const all: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await run(from, from + 999);
    if (error) return { data: all, error: error.message };
    all.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return { data: all, error: null };
}

export function computeStats(
  txs: Tx[],
  ym: YM,
  catMap: Map<string, Cat>,
  startDay: number
): Stats {
  const today = new Date();
  const days = periodDays(ym, startDay);
  const first = periodStart(ym, startDay);
  const daily: DayStat[] = Array.from({ length: days }, (_, i) => {
    const dt = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    return { idx: i, day: dt.getDate(), amount: 0, date: dt.getTime() };
  });
  const isCurrent = sameYM(ym, periodOf(today, startDay));
  const todayIdx = dayIndex(today, ym, startDay);
  const sums = new Map<string, number>();
  let expense = 0;
  let income = 0;
  let uncatCount = 0;
  let todaySpent = 0;

  for (const t of txs) {
    if (t.type === "transfer") continue;
    if (t.type === "income") {
      income += t.amount;
      continue;
    }
    expense += t.amount;
    const i = dayIndex(new Date(t.occurred_at), ym, startDay);
    if (i >= 0 && i < days) daily[i].amount += t.amount;
    if (isCurrent && i === todayIdx) todaySpent += t.amount;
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
    isCurrent,
    todayDay: isCurrent ? todayIdx + 1 : days,
    daysInMonth: days,
    uncatCount,
    todaySpent,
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
export async function learnRule(
  merchant: string,
  categoryId: string,
  type: "expense" | "income" = "expense"
) {
  if (!merchant || merchant === UNKNOWN) return;
  const { error } = await supabase
    .from("category_rules")
    .upsert({ keyword: merchant, category_id: categoryId }, { onConflict: "user_id,keyword" });
  if (error) console.error("규칙 저장 오류:", error);
  const { error: e2 } = await supabase
    .from("transactions")
    .update({ category_id: categoryId })
    .eq("merchant", merchant)
    .eq("type", type)
    .is("category_id", null)
    .is("deleted_at", null);
  if (e2) console.error("일괄 분류 오류:", e2);

}

export type Alias = { id: string; keyword: string; alias: string };

// 키워드가 가맹점 이름에 들어 있으면 별칭으로 바꿔 보여줌 (긴 키워드 우선)
export function applyAlias(merchant: string, aliases: Alias[]): string {
  const m = merchant.toLowerCase();
  let best: Alias | null = null;
  for (const a of aliases) {
    if (m.includes(a.keyword.toLowerCase()) && (!best || a.keyword.length > best.keyword.length)) {
      best = a;
    }
  }
  return best ? best.alias : merchant;
}

// 지출 내역에는 지출 카테고리만, 수입 내역에는 수입 카테고리만 보여줌
export const catsFor = (cats: Cat[], type: string) =>
  cats.filter((c) => (type === "income" ? c.kind === "income" : c.kind !== "income"));