import { Alias, applyAlias } from "./lib";

export type TxLite = { merchant: string; amount: number; occurred_at: string };

export type Detected = {
  name: string;
  amount: number; // 가장 최근 결제 금액
  firstAmount: number; // 처음 결제 금액
  count: number;
  first: Date;
  last: Date;
  active: boolean; // 최근 45일 안에 결제했는지
};

const DAY = 86_400_000;

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// 같은 곳에서 한 달 간격으로 3번 이상 결제됐다면 구독으로 봄 (가격이 조금 오르는 것은 허용)
export function detectSubs(rows: TxLite[], aliases: Alias[], now = Date.now()): Detected[] {
  const by = new Map<string, TxLite[]>();
  for (const r of rows) {
    const name = applyAlias(r.merchant.trim(), aliases);
    if (!name || name === "확인 필요") continue;
    const arr = by.get(name);
    if (arr) arr.push(r);
    else by.set(name, [r]);
  }

  const out: Detected[] = [];
  for (const [name, list] of by) {
    if (list.length < 3) continue;
    const med = median(list.map((x) => Number(x.amount)));
    const close = list
      .filter((x) => Math.abs(Number(x.amount) - med) <= med * 0.3)
      .sort((a, b) => (a.occurred_at < b.occurred_at ? -1 : 1));
    if (close.length < 3) continue;

    const times = close.map((x) => new Date(x.occurred_at));
    if (new Set(times.map((d) => d.getFullYear() * 12 + d.getMonth())).size < 3) continue;

    const gaps: number[] = [];
    for (let i = 1; i < times.length; i++) gaps.push((times[i].getTime() - times[i - 1].getTime()) / DAY);
    if (gaps.filter((g) => g >= 24 && g <= 38).length / gaps.length < 0.7) continue;

    const last = times[times.length - 1];
    out.push({
      name,
      amount: Number(close[close.length - 1].amount),
      firstAmount: Number(close[0].amount),
      count: close.length,
      first: times[0],
      last,
      active: (now - last.getTime()) / DAY <= 45,
    });
  }
  return out;
}