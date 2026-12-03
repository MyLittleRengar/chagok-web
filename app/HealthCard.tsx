"use client";
import { useEffect, useMemo, useState } from "react";
import { ProgressBar, card } from "./ui";
import { currentYM, useStartDay } from "./period";
import { Per, aggregate, emergencyOf, fetchLiquid, fetchPastRows, scoreOf } from "./health";

const R = 52;
const C = 2 * Math.PI * R;

export function HealthCard({ totalBudget }: { totalBudget: number }) {
  const s = useStartDay();
  const [data, setData] = useState<{ per: Per[]; liquid: number; has: boolean; error: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cur = currentYM(s);
      const [rows, liq] = await Promise.all([fetchPastRows(s, cur), fetchLiquid()]);
      if (!alive) return;
      setData({ per: aggregate(rows.data, s, cur), liquid: liq.liquid, has: liq.has, error: !!rows.error });
    })();
    return () => {
      alive = false;
    };
  }, [s]);

  const res = useMemo(
    () => (data && !data.error ? scoreOf(data.per, totalBudget, emergencyOf(data.per, data.liquid, data.has)) : null),
    [data, totalBudget]
  );

  const total = res?.total ?? null;
  const color = total === null ? "#9ca3af" : total >= 85 ? "#22c55e" : total >= 70 ? "#6366f1" : total >= 50 ? "#f59e0b" : "#ef4444";
  const label =
    total === null ? "" : total >= 85 ? "아주 건강해요" : total >= 70 ? "건강해요" : total >= 50 ? "보통이에요" : "점검이 필요해요";

  return (
    <section className={card}>
      <h2 className="font-bold">가계 건강 점수</h2>
      {data === null ? (
        <p className="py-10 text-center text-sm text-neutral-500">계산 중...</p>
      ) : data.error ? (
        <p className="py-10 text-center text-sm text-neutral-500">불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.</p>
      ) : !res || total === null ? (
        <p className="py-10 text-center text-sm text-neutral-500">
          지난 기간의 기록이 쌓이면 점수를 계산해 드려요. 끝난 기간이 하나 이상 필요해요.
        </p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(128,128,128,0.18)" strokeWidth="11" />
                <circle
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke={color}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${(total / 100) * C} ${C}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold tabular-nums">{total}</span>
                <span className="text-xs text-neutral-500">/ 100</span>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-xl font-extrabold" style={{ color }}>
                {label}
              </p>
              <p className="mt-1 text-sm text-neutral-500">
                최근 {res.periods}개 기간 기준이에요. 자료가 없는 항목은 빼고 계산해요.
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-4">
            {res.parts.map((p) => (
              <li key={p.key}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{p.label}</span>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {p.value}
                    {p.score !== null && ` · ${Math.round(p.score)}/${p.max}점`}
                  </span>
                </div>
                {p.score !== null ? (
                  <ProgressBar value={p.score} max={p.max} color={color} />
                ) : (
                  <div className="h-2.5 rounded-full bg-neutral-100 dark:bg-neutral-800" />
                )}
                <p className="mt-1 text-xs text-neutral-500">{p.tip}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}