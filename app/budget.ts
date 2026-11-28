import { pad } from "./lib";
import type { YM } from "./period";

export type Override = { period: string; key: string; amount: number };
export type SpentSnap = { total: number; byCat: Record<string, number> };
export type BudgetCalc = {
  eff: Record<string, number>; // 최종 예산 (기본 또는 이번 달 조정 + 이월)
  carry: Record<string, number>; // 이월된 금액
  overridden: Set<string>; // 이번 달만 조정한 항목
};

export const periodKey = (ym: YM) => `${ym.y}-${pad(ym.m + 1)}`;

export function computeBudgets(
  base: Record<string, number>,
  ovr: Override[],
  ym: YM,
  prevYm: YM,
  carryOn: boolean,
  prev: SpentSnap | null
): BudgetCalc {
  const cur = periodKey(ym);
  const pv = periodKey(prevYm);
  const curO = new Map(ovr.filter((o) => o.period === cur).map((o) => [o.key, o.amount]));
  const prevO = new Map(ovr.filter((o) => o.period === pv).map((o) => [o.key, o.amount]));

  const eff: Record<string, number> = {};
  const carry: Record<string, number> = {};
  const keys = new Set([...Object.keys(base), ...curO.keys()]);

  for (const key of keys) {
    const b = curO.get(key) ?? base[key] ?? 0;
    let c = 0;
    if (carryOn && prev) {
      const pb = prevO.get(key) ?? base[key] ?? 0;
      const spent = key === "total" ? prev.total : (prev.byCat[key] ?? 0);
      c = pb > 0 ? Math.max(0, pb - spent) : 0;
    }
    if (b + c > 0) eff[key] = b + c;
    if (c > 0) carry[key] = c;
  }
  return { eff, carry, overridden: new Set(curO.keys()) };
}