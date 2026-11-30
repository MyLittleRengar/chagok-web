"use client";
import { useMemo } from "react";
import { ProgressBar, card } from "./ui";
import { Stats, Tx, YM, won } from "./lib";
import { dateOfIndex, dayIndex, useStartDay } from "./period";

const BANDS = ["새벽 0–4시", "아침 4–8시", "오전 8–12시", "오후 12–16시", "저녁 16–20시", "밤 20–24시"];

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-neutral-50 p-4 dark:bg-neutral-800/50">
      <p className="text-xs text-neutral-500">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

export function PatternCard({ ym, txs, stats }: { ym: YM; txs: Tx[]; stats: Stats }) {
  const s = useStartDay();

  const m = useMemo(() => {
    const exp = txs.filter((t) => t.type === "expense");
    if (exp.length === 0) return null;
    const days = stats.daysInMonth;
    const upto = stats.isCurrent ? stats.todayDay : days;

    let wkDays = 0;
    let weDays = 0;
    for (let i = 0; i < upto; i++) {
      const dw = dateOfIndex(ym, s, i).getDay();
      if (dw === 0 || dw === 6) weDays++;
      else wkDays++;
    }

    let wkSum = 0;
    let weSum = 0;
    let night = 0;
    let small = 0;
    let smallN = 0;
    const third = [0, 0, 0];
    const bands = new Array<number>(6).fill(0);
    for (const t of exp) {
      const d = new Date(t.occurred_at);
      const dw = d.getDay();
      if (dw === 0 || dw === 6) weSum += t.amount;
      else wkSum += t.amount;
      const h = d.getHours();
      bands[Math.floor(h / 4)] += t.amount;
      if (h >= 22 || h < 5) night += t.amount;
      if (t.amount <= 5000) {
        small += t.amount;
        smallN++;
      }
      const i = dayIndex(d, ym, s);
      third[Math.min(2, Math.max(0, Math.floor((i * 3) / days)))] += t.amount;
    }

    const total = stats.expense;
    const topBand = bands.indexOf(Math.max(...bands));
    return {
      wkAvg: wkDays > 0 ? Math.round(wkSum / wkDays) : 0,
      weAvg: weDays > 0 ? Math.round(weSum / weDays) : 0,
      wkDays,
      weDays,
      third,
      total,
      night,
      small,
      smallN,
      topBand,
      topBandSum: bands[topBand],
      avgTx: Math.round(total / exp.length),
      count: exp.length,
    };
  }, [txs, stats, ym, s]);

  const pct = (v: number, t: number) => (t > 0 ? Math.round((v / t) * 100) : 0);

  let weekdayText = "";
  if (m && m.wkAvg > 0 && m.weDays > 0) {
    const ratio = m.weAvg / m.wkAvg;
    weekdayText =
      ratio >= 1.2
        ? `주말에 평일보다 ${Math.round((ratio - 1) * 100)}% 더 써요`
        : ratio <= 0.8
          ? `평일에 주말보다 ${Math.round((1 / ratio - 1) * 100)}% 더 써요`
          : "평일과 주말을 비슷하게 써요";
  } else if (m && m.weDays === 0) {
    weekdayText = "아직 주말이 지나지 않았어요";
  }

  return (
    <section className={card}>
      <h2 className="font-bold">소비 패턴</h2>
      {!m ? (
        <p className="py-10 text-center text-sm text-neutral-500">지출이 쌓이면 패턴을 분석해 드려요</p>
      ) : (
        <div className="mt-3 space-y-3">
          <Tile label="평일 vs 주말 (하루 평균)">
            <div className="space-y-2">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span>평일</span>
                  <span className="font-semibold tabular-nums">{won(m.wkAvg)}</span>
                </div>
                <ProgressBar value={m.wkAvg} max={Math.max(m.wkAvg, m.weAvg, 1)} />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span>주말</span>
                  <span className="font-semibold tabular-nums">{m.weDays > 0 ? won(m.weAvg) : "-"}</span>
                </div>
                <ProgressBar value={m.weAvg} max={Math.max(m.wkAvg, m.weAvg, 1)} color="#38bdf8" />
              </div>
            </div>
            {weekdayText && <p className="mt-2 text-xs text-neutral-500">{weekdayText}</p>}
          </Tile>

          <Tile label="기간의 초반 · 중반 · 후반">
            <div className="flex h-4 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
              {m.third.map((v, i) => (
                <div
                  key={i}
                  className="h-full"
                  style={{
                    width: `${pct(v, m.total)}%`,
                    background: ["#6366f1", "#8b5cf6", "#d946ef"][i],
                  }}
                />
              ))}
            </div>
            <div className="mt-2 grid grid-cols-3 text-center text-xs text-neutral-500">
              {["초반", "중반", "후반"].map((n, i) => (
                <div key={n}>
                  <p>{n}</p>
                  <p className="font-semibold text-neutral-800 tabular-nums dark:text-neutral-200">
                    {pct(m.third[i], m.total)}%
                  </p>
                </div>
              ))}
            </div>
          </Tile>

          <div className="grid grid-cols-2 gap-3">
            <Tile label="심야 결제 (22시~5시)">
              <p className="text-lg font-bold tabular-nums">{pct(m.night, m.total)}%</p>
              <p className="text-xs text-neutral-500 tabular-nums">{won(m.night)}</p>
            </Tile>
            <Tile label="소액 지출 (5천원 이하)">
              <p className="text-lg font-bold tabular-nums">{m.smallN}건</p>
              <p className="text-xs text-neutral-500 tabular-nums">
                {won(m.small)} · {pct(m.small, m.total)}%
              </p>
            </Tile>
            <Tile label="가장 많이 쓰는 시간대">
              <p className="text-base font-bold">{BANDS[m.topBand]}</p>
              <p className="text-xs text-neutral-500 tabular-nums">{won(m.topBandSum)}</p>
            </Tile>
            <Tile label="결제 1건 평균">
              <p className="text-lg font-bold tabular-nums">{won(m.avgTx)}</p>
              <p className="text-xs text-neutral-500">{m.count}건 기준</p>
            </Tile>
          </div>
        </div>
      )}
    </section>
  );
}