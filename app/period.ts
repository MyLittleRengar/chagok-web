import { createContext, useContext } from "react";

export type YM = { y: number; m: number };

export const StartDayContext = createContext<number>(1);
export const useStartDay = () => useContext(StartDayContext);

const DAY_MS = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const clampDay = (n: number) => Math.min(28, Math.max(1, Math.floor(n) || 1));

// ym은 '기간이 시작되는 달'이에요. 예) 시작일 25일의 2026.11 = 11월 25일 ~ 12월 24일
export const periodStart = (ym: YM, s: number) => new Date(ym.y, ym.m, s);
export const periodEnd = (ym: YM, s: number) => new Date(ym.y, ym.m + 1, s);
export const periodDays = (ym: YM, s: number) =>
  Math.round((periodEnd(ym, s).getTime() - periodStart(ym, s).getTime()) / DAY_MS);

export function periodOf(d: Date, s: number): YM {
  const b =
    d.getDate() >= s
      ? new Date(d.getFullYear(), d.getMonth(), 1)
      : new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return { y: b.getFullYear(), m: b.getMonth() };
}

export const currentYM = (s: number) => periodOf(new Date(), s);

export function shiftYM(ym: YM, delta: number): YM {
  const d = new Date(ym.y, ym.m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}

export const sameYM = (a: YM, b: YM) => a.y === b.y && a.m === b.m;

// 기간 시작일부터 며칠째인지 (0부터)
export function dayIndex(d: Date, ym: YM, s: number): number {
  return Math.round((midnight(d).getTime() - periodStart(ym, s).getTime()) / DAY_MS);
}

export function dateOfIndex(ym: YM, s: number, idx: number): Date {
  const st = periodStart(ym, s);
  return new Date(st.getFullYear(), st.getMonth(), st.getDate() + idx);
}

export function rangeText(ym: YM, s: number): string {
  if (s === 1) return "";
  const a = periodStart(ym, s);
  const b = dateOfIndex(ym, s, periodDays(ym, s) - 1);
  return `${a.getMonth() + 1}.${a.getDate()} ~ ${b.getMonth() + 1}.${b.getDate()}`;
}

const SD_KEY = "chagok:startDay";
export function cachedStartDay(): number {
  try {
    return clampDay(Number(localStorage.getItem(SD_KEY)));
  } catch {
    return 1;
  }
}
export function cacheStartDay(d: number) {
  try {
    localStorage.setItem(SD_KEY, String(d));
  } catch {
    /* 무시 */
  }
}