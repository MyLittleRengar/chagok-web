import type { Cat, CatStat, DayStat, Stats, Tx } from "./lib";
import { pad } from "./lib";
import { periodEnd, periodStart, rangeText } from "./period";
import type { YM } from "./period";

export type RangeMode = "month" | "week" | "quarter" | "custom";
export type Custom = { from: string; to: string }; // YYYY-MM-DD (끝 날짜 포함)
export type DateRange = {
  mode: RangeMode;
  start: Date;
  end: Date; // 끝 날짜의 다음 날 0시 (포함하지 않음)
  label: string;
  sub: string;
  days: number;
};

export const MAX_CUSTOM_DAYS = 400;
const DAY = 86_400_000;

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
const md = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`;
export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseDate(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

export function buildRange(
  mode: RangeMode,
  ym: YM,
  startDay: number,
  anchorMs: number,
  custom: Custom | null
): DateRange {
  const today = dayStart(new Date());

  if (mode === "week") {
    const a = dayStart(new Date(anchorMs));
    const start = addDays(a, -((a.getDay() + 6) % 7)); // 월요일 시작
    const end = addDays(start, 7);
    const cur = addDays(today, -((today.getDay() + 6) % 7));
    const wk = diffDays(start, cur) / 7;
    return {
      mode,
      start,
      end,
      label: `${md(start)} ~ ${md(addDays(end, -1))}`,
      sub: wk === 0 ? "이번 주" : wk === 1 ? "지난주" : wk > 1 ? `${wk}주 전` : `${-wk}주 후`,
      days: 7,
    };
  }

  if (mode === "quarter") {
    const a = new Date(anchorMs);
    const q = Math.floor(a.getMonth() / 3);
    const start = new Date(a.getFullYear(), q * 3, 1);
    const end = new Date(a.getFullYear(), q * 3 + 3, 1);
    return {
      mode,
      start,
      end,
      label: `${a.getFullYear()}년 ${q + 1}분기`,
      sub: `${q * 3 + 1}월 ~ ${q * 3 + 3}월`,
      days: diffDays(start, end),
    };
  }

  if (mode === "custom") {
    const from = parseDate(custom?.from ?? "") ?? addDays(today, -29);
    let to = parseDate(custom?.to ?? "") ?? today;
    if (to < from) to = from;
    const end = addDays(to, 1);
    const days = diffDays(from, end);
    return { mode, start: from, end, label: `${md(from)} ~ ${md(to)}`, sub: `${days}일`, days };
  }

  const start = periodStart(ym, startDay);
  const end = periodEnd(ym, startDay);
  return {
    mode: "month",
    start,
    end,
    label: `${ym.y}.${pad(ym.m + 1)}`,
    sub: rangeText(ym, startDay),
    days: diffDays(start, end),
  };
}

export function shiftAnchor(mode: RangeMode, anchorMs: number, delta: number): number {
  const a = new Date(anchorMs);
  if (mode === "week") return addDays(a, 7 * delta).getTime();
  if (mode === "quarter") return new Date(a.getFullYear(), a.getMonth() + 3 * delta, 1).getTime();
  return anchorMs;
}

export function shiftCustom(c: Custom, delta: number): Custom {
  const f = parseDate(c.from);
  const t = parseDate(c.to);
  if (!f || !t) return c;
  const span = diffDays(f, t) + 1;
  return { from: toDateStr(addDays(f, span * delta)), to: toDateStr(addDays(t, span * delta)) };
}

// 월·주·분기·직접 지정 어느 기간이든 같은 모양의 통계를 만듦
export function computeRangeStats(txs: Tx[], r: DateRange, catMap: Map<string, Cat>): Stats {
  const days = Math.max(1, r.days);
  const daily: DayStat[] = Array.from({ length: days }, (_, i) => {
    const dt = addDays(r.start, i);
    return { idx: i, day: dt.getDate(), amount: 0, date: dt.getTime() };
  });
  const today = dayStart(new Date());
  const isCurrent = today >= r.start && today < r.end;
  const todayIdx = isCurrent ? diffDays(r.start, today) : days - 1;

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
    const i = diffDays(r.start, dayStart(new Date(t.occurred_at)));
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