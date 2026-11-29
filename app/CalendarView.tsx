"use client";
import { useMemo } from "react";
import { card } from "./ui";
import { Tx, YM, short } from "./lib";
import { dateOfIndex, dayIndex, periodDays, useStartDay } from "./period";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
type Cell = { idx: number; day: number; exp: number; inc: number } | null;

export function CalendarView({
  ym,
  txs,
  selected,
  onSelect,
}: {
  ym: YM;
  txs: Tx[];
  selected: number | null; // 기간 시작일부터 며칠째인지 (0부터)
  onSelect: (idx: number | null) => void;
}) {
  const s = useStartDay();
  const { cells, max, todayIdx } = useMemo(() => {
    const days = periodDays(ym, s);
    const lead = dateOfIndex(ym, s, 0).getDay();
    const exp: number[] = Array(days).fill(0);
    const inc: number[] = Array(days).fill(0);
    for (const t of txs) {
      const i = dayIndex(new Date(t.occurred_at), ym, s);
      if (i < 0 || i >= days) continue;
      if (t.type === "transfer") continue;
      if (t.type === "income") inc[i] += t.amount;
      else exp[i] += t.amount;
    }
    const cells: Cell[] = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let i = 0; i < days; i++) {
      cells.push({ idx: i, day: dateOfIndex(ym, s, i).getDate(), exp: exp[i], inc: inc[i] });
    }
    const ti = dayIndex(new Date(), ym, s);
    return { cells, max: Math.max(1, ...exp), todayIdx: ti >= 0 && ti < days ? ti : -1 };
  }, [ym, txs, s]);

  return (
    <section className={`${card} p-3 sm:p-5`}>
      <div className="grid grid-cols-7 text-center text-xs font-medium">
        {WEEK.map((w, i) => (
          <div
            key={w}
            className={`py-2 ${i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : "text-neutral-400"}`}
          >
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) =>
          c ? (
            <button
              key={c.idx}
              onClick={() => onSelect(selected === c.idx ? null : c.idx)}
              className={`flex aspect-4/5 flex-col items-center justify-between rounded-xl p-1 text-xs transition ${selected === c.idx ? "ring-2 ring-indigo-500" : ""
                }`}
              style={{
                background:
                  c.exp > 0
                    ? `color-mix(in srgb, var(--ac1) ${Math.round(8 + 35 * (c.exp / max))}%, transparent)`
                    : "transparent",
              }}
            >
              <span
                className={
                  c.idx === todayIdx
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 font-bold text-white"
                    : "font-medium"
                }
              >
                {c.day}
              </span>
              <span className="flex flex-col items-center leading-tight tabular-nums">
                {c.inc > 0 && (
                  <span className="text-[10px] text-blue-600 dark:text-blue-400">+{short(c.inc)}</span>
                )}
                {c.exp > 0 && <span className="text-[10px] font-semibold">{short(c.exp)}</span>}
              </span>
            </button>
          ) : (
            <div key={`e${i}`} />
          )
        )}
      </div>
    </section>
  );
}