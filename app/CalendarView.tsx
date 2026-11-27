"use client";
import { useMemo } from "react";
import { card } from "./ui";
import { Tx, YM, short } from "./lib";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
type Cell = { day: number; exp: number; inc: number } | null;

export function CalendarView({
  ym,
  txs,
  selected,
  onSelect,
}: {
  ym: YM;
  txs: Tx[];
  selected: number | null;
  onSelect: (d: number | null) => void;
}) {
  const { cells, max, todayDay } = useMemo(() => {
    const days = new Date(ym.y, ym.m + 1, 0).getDate();
    const lead = new Date(ym.y, ym.m, 1).getDay();
    const exp: number[] = Array(days + 1).fill(0);
    const inc: number[] = Array(days + 1).fill(0);
    for (const t of txs) {
      const d = new Date(t.occurred_at).getDate();
      if (t.type === "income") inc[d] += t.amount;
      else exp[d] += t.amount;
    }
    const cells: Cell[] = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push({ day: d, exp: exp[d], inc: inc[d] });
    const now = new Date();
    const todayDay = now.getFullYear() === ym.y && now.getMonth() === ym.m ? now.getDate() : 0;
    return { cells, max: Math.max(1, ...exp), todayDay };
  }, [ym, txs]);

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
              key={c.day}
              onClick={() => onSelect(selected === c.day ? null : c.day)}
              className={`flex aspect-[4/5] flex-col items-center justify-between rounded-xl p-1 text-xs transition ${
                selected === c.day ? "ring-2 ring-indigo-500" : ""
              }`}
              style={{
                background:
                  c.exp > 0 ? `rgba(99,102,241,${0.08 + 0.35 * (c.exp / max)})` : "transparent",
              }}
            >
              <span
                className={
                  c.day === todayDay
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