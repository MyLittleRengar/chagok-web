"use client";
import { useEffect, useState } from "react";
import { ProgressBar, card } from "./ui";
import { won } from "./lib";
import { currentYM, useStartDay } from "./period";
import { Emergency, aggregate, emergencyGrade, emergencyOf, fetchLiquid, fetchPastRows } from "./health";

const TONE = {
  bad: "text-red-500",
  warn: "text-amber-600 dark:text-amber-400",
  ok: "text-emerald-600 dark:text-emerald-400",
  good: "text-emerald-600 dark:text-emerald-400",
} as const;

export function EmergencyCard({ version = 0 }: { version?: number }) {
  const s = useStartDay();
  const [d, setD] = useState<{ em: Emergency; error: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cur = currentYM(s);
      const [rows, liq] = await Promise.all([fetchPastRows(s, cur), fetchLiquid()]);
      if (!alive) return;
      setD({ em: emergencyOf(aggregate(rows.data, s, cur), liq.liquid, liq.has), error: !!rows.error || liq.error });
    })();
    return () => {
      alive = false;
    };
  }, [s, version]);

  const em = d?.em;
  const goal = em ? em.avgExpense * 6 : 0;

  return (
    <section className={card}>
      <h2 className="font-bold">비상금 지표</h2>
      <p className="mt-1 text-sm text-neutral-500">은행 계좌와 현금으로 수입 없이 얼마나 버틸 수 있는지 보여줘요.</p>
      {!d ? (
        <p className="py-8 text-center text-sm text-neutral-500">계산 중...</p>
      ) : d.error ? (
        <p className="py-8 text-center text-sm text-neutral-500">불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.</p>
      ) : !em || !em.hasAccounts ? (
        <p className="py-8 text-center text-sm text-neutral-500">은행 계좌나 현금 계정을 등록하면 계산해 드려요.</p>
      ) : em.months === null ? (
        <p className="py-8 text-center text-sm text-neutral-500">끝난 기간의 지출 기록이 쌓이면 계산해 드려요.</p>
      ) : (
        <>
          <p className="mt-3 text-3xl font-extrabold tabular-nums">
            {em.months.toFixed(1)}개월
            <span className={`ml-2 text-sm font-semibold ${TONE[emergencyGrade(em.months).tone]}`}>
              {emergencyGrade(em.months).text}
            </span>
          </p>
          <div className="mt-3">
            <ProgressBar value={Math.min(em.months, 6)} max={6} color="#22c55e" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-neutral-500">현금성 자산</p>
              <p className="font-bold tabular-nums">{won(em.liquid)}</p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">월 평균 지출</p>
              <p className="font-bold tabular-nums">{won(em.avgExpense)}</p>
            </div>
          </div>
          <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
            {em.liquid >= goal
              ? `6개월치 생활비(${won(goal)})를 이미 갖췄어요`
              : `6개월치 생활비 ${won(goal)}까지 ${won(goal - em.liquid)} 남았어요`}
          </p>
        </>
      )}
    </section>
  );
}