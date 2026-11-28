import { periodEnd, periodStart } from "./period";
import type { YM } from "./period";

export const clampedDate = (y: number, m: number, d: number) => {
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d, last));
};

// 선택한 기간 안에서 매월 d일이 돌아오는 날짜
export function dueInPeriod(ym: YM, s: number, d: number): Date | null {
  const a = periodStart(ym, s);
  const b = periodEnd(ym, s);
  for (let k = 0; k < 2; k++) {
    const c = clampedDate(a.getFullYear(), a.getMonth() + k, d);
    if (c >= a && c < b) return c;
  }
  return null;
}

export type InstLike = {
  total_months: number;
  paid_count: number;
  day_of_month: number;
  start_month: string;
};

export function instNextDue(i: InstLike): Date | null {
  if (i.paid_count >= i.total_months) return null;
  const st = new Date(`${i.start_month}T00:00:00`);
  return clampedDate(st.getFullYear(), st.getMonth() + i.paid_count, i.day_of_month);
}

export function instLastDue(i: InstLike): Date | null {
  if (i.paid_count <= 0) return null;
  const st = new Date(`${i.start_month}T00:00:00`);
  return clampedDate(st.getFullYear(), st.getMonth() + i.paid_count - 1, i.day_of_month);
}

// 오늘이면 0, 내일이면 1, 어제면 -1
export function daysUntil(d: Date): number {
  const t = new Date();
  const a = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((d.getTime() - a.getTime()) / 86_400_000);
}

// 이번 기간 내역에 같은 이름·같은 구분의 내역이 있으면 결제된 것으로 봄
export function isPaid(txs: { merchant: string; type: string }[], name: string, type: string) {
  const n = name.trim().toLowerCase();
  return txs.some((t) => t.type === type && t.merchant.trim().toLowerCase() === n);
}