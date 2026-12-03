import { fetchAll, supabase } from "./lib";
import { periodOf, periodStart, shiftYM } from "./period";
import type { YM } from "./period";

export type HRow = { amount: number; type: string; tags: string[] | null; occurred_at: string };
export type Per = { inc: number; exp: number; fixed: number };
export type Part = { key: string; label: string; max: number; score: number | null; value: string; tip: string };
export type Emergency = { liquid: number; avgExpense: number; months: number | null; hasAccounts: boolean };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const FIXED_TAGS = ["반복", "할부", "대출"];

// 끝난 최근 n개 기간의 내역
export function fetchPastRows(s: number, cur: YM, n = 3) {
  const start = periodStart(shiftYM(cur, -n), s);
  const end = periodStart(cur, s);
  return fetchAll<HRow>((f, t) =>
    supabase
      .from("transactions")
      .select("amount, type, tags, occurred_at")
      .is("deleted_at", null)
      .neq("type", "transfer")
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString())
      .order("occurred_at", { ascending: false })
      .order("id")
      .range(f, t)
  );
}

// 바로 꺼내 쓸 수 있는 현금성 자산 (은행 계좌 + 현금)
export async function fetchLiquid(): Promise<{ liquid: number; has: boolean; error: boolean }> {
  const { data, error } = await supabase.from("accounts").select("kind, balance").in("kind", ["bank", "cash"]);
  if (error) return { liquid: 0, has: false, error: true };
  const rows = data ?? [];
  return { liquid: rows.reduce((s, r) => s + Number(r.balance), 0), has: rows.length > 0, error: false };
}

export function aggregate(rows: HRow[], s: number, cur: YM, n = 3): Per[] {
  const per: Per[] = Array.from({ length: n }, () => ({ inc: 0, exp: 0, fixed: 0 }));
  const base = shiftYM(cur, -n);
  for (const r of rows) {
    const p = periodOf(new Date(r.occurred_at), s);
    const i = p.y * 12 + p.m - (base.y * 12 + base.m);
    if (i < 0 || i >= n) continue;
    const a = Number(r.amount);
    if (r.type === "income") per[i].inc += a;
    else if (r.type === "expense") {
      per[i].exp += a;
      if ((r.tags ?? []).some((t) => FIXED_TAGS.includes(t))) per[i].fixed += a;
    }
  }
  return per;
}

export function emergencyOf(per: Per[], liquid: number, has: boolean): Emergency {
  const used = per.filter((p) => p.exp > 0);
  const avg = used.length ? used.reduce((s, p) => s + p.exp, 0) / used.length : 0;
  return { liquid, avgExpense: Math.round(avg), months: has && avg > 0 ? liquid / avg : null, hasAccounts: has };
}

export function emergencyGrade(months: number): { text: string; tone: "bad" | "warn" | "ok" | "good" } {
  if (months < 1) return { text: "한 달도 버티기 어려워요", tone: "bad" };
  if (months < 3) return { text: "조금 부족해요", tone: "warn" };
  if (months < 6) return { text: "안정적이에요", tone: "ok" };
  return { text: "충분해요", tone: "good" };
}

export function scoreOf(per: Per[], budgetTotal: number, em: Emergency) {
  const withExp = per.filter((p) => p.exp > 0);
  const parts: Part[] = [];

  // 저축률
  const incP = per.filter((p) => p.inc > 0);
  if (incP.length > 0) {
    const rate = incP.reduce((s, p) => s + (p.inc - p.exp) / p.inc, 0) / incP.length;
    parts.push({
      key: "save",
      label: "저축률",
      max: 30,
      score: 30 * clamp(rate / 0.2, 0, 1),
      value: `${Math.round(rate * 100)}%`,
      tip: rate >= 0.2 ? "수입의 20% 이상을 모으고 있어요" : "수입의 20%를 모으면 만점이에요",
    });
  } else {
    parts.push({ key: "save", label: "저축률", max: 30, score: null, value: "-", tip: "수입을 기록하면 계산돼요" });
  }

  // 예산 준수
  if (budgetTotal > 0 && withExp.length > 0) {
    const pts = withExp.map((p) => {
      const r = p.exp / budgetTotal;
      return r <= 1 ? 1 : r <= 1.2 ? 0.5 : 0;
    });
    const within = withExp.filter((p) => p.exp <= budgetTotal).length;
    parts.push({
      key: "budget",
      label: "예산 준수",
      max: 25,
      score: 25 * (pts.reduce<number>((a, b) => a + b, 0) / pts.length),
      value: `${within}/${withExp.length}기간 지킴`,
      tip: within === withExp.length ? "예산 안에서 잘 쓰고 있어요" : "예산을 넘긴 기간이 있어요. 큰 지출 항목을 점검해 보세요",
    });
  } else {
    parts.push({ key: "budget", label: "예산 준수", max: 25, score: null, value: "-", tip: "월 전체 예산을 정하면 계산돼요" });
  }

  // 고정비 비율 (반복·할부·대출 태그가 붙은 지출 / 수입)
  const incSum = per.reduce((s, p) => s + p.inc, 0);
  const fixedSum = per.reduce((s, p) => s + p.fixed, 0);
  if (incSum > 0) {
    const r = fixedSum / incSum;
    parts.push({
      key: "fixed",
      label: "고정비 비율",
      max: 20,
      score: 20 * clamp((0.8 - r) / 0.4, 0, 1),
      value: `${Math.round(r * 100)}%`,
      tip: r <= 0.4 ? "수입 대비 고정비가 알맞아요" : "수입 대비 고정비를 40% 이하로 줄이면 만점이에요 (반복·할부·대출 기준)",
    });
  } else {
    parts.push({ key: "fixed", label: "고정비 비율", max: 20, score: null, value: "-", tip: "수입을 기록하면 계산돼요" });
  }

  // 비상금
  if (em.months !== null) {
    parts.push({
      key: "emergency",
      label: "비상금",
      max: 25,
      score: 25 * clamp(em.months / 6, 0, 1),
      value: `${em.months.toFixed(1)}개월`,
      tip: em.months >= 6 ? "6개월 이상 버틸 수 있어요" : "현금성 자산이 6개월 생활비가 되면 만점이에요",
    });
  } else {
    parts.push({
      key: "emergency",
      label: "비상금",
      max: 25,
      score: null,
      value: "-",
      tip: em.hasAccounts ? "지출 기록이 쌓이면 계산돼요" : "자산 탭에 계좌나 현금을 등록하면 계산돼요",
    });
  }

  const active = parts.filter((p) => p.score !== null);
  const maxSum = active.reduce((s, p) => s + p.max, 0);
  const total =
    withExp.length === 0 || maxSum === 0
      ? null
      : Math.round((active.reduce((s, p) => s + (p.score ?? 0), 0) / maxSum) * 100);
  return { parts, total, periods: withExp.length };
}