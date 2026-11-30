"use client";
import { useMemo, useState } from "react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Sheet, inputCls } from "./ui";
import { ChartTip } from "./ChartTip";
import { won } from "./lib";

export type SimGoal = {
  name: string;
  emoji: string;
  target_amount: number;
  saved_amount: number;
  deadline: string | null;
};

const up = (n: number, step = 10_000) => Math.ceil(n / step) * step;
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

export function GoalSimulator({ goal, onClose }: { goal: SimGoal; onClose: () => void }) {
  const remain = Math.max(0, goal.target_amount - goal.saved_amount);
  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  const monthsToDl = useMemo(() => {
    if (!goal.deadline) return null;
    const dl = new Date(`${goal.deadline}T00:00:00`);
    const diff = Math.ceil((dl.getTime() - today.getTime()) / (86_400_000 * 30));
    return diff >= 1 ? diff : null;
  }, [goal.deadline, today]);

  const needMonthly = monthsToDl ? up(remain / monthsToDl) : null;
  const sliderMax = Math.max(500_000, up(remain / 6, 100_000), needMonthly ?? 0);
  const [monthly, setMonthly] = useState(() => Math.min(sliderMax, needMonthly ?? up(remain / 12)));
  const [rate, setRate] = useState("0");

  const sim = useMemo(() => {
    const r = Math.max(0, Number(rate) || 0) / 100 / 12;
    let bal = goal.saved_amount;
    let months: number | null = remain === 0 ? 0 : null;
    const series: number[] = [bal];
    for (let i = 1; i <= 600; i++) {
      bal = bal * (1 + r) + monthly;
      series.push(Math.round(bal));
      if (months === null && bal >= goal.target_amount) months = i;
      if (months !== null && i >= months + 3 && i >= (monthsToDl ?? 0)) break;
      if (months === null && i >= 120) break;
    }
    const data = series.slice(0, 121).map((v, i) => {
      const d = addMonths(today, i);
      return {
        i,
        label: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}`,
        bal: v,
        target: goal.target_amount,
      };
    });
    return { months, data };
  }, [rate, monthly, goal.saved_amount, goal.target_amount, remain, monthsToDl, today]);

  const finish = sim.months !== null ? addMonths(today, sim.months) : null;
  const gap = sim.months !== null && monthsToDl !== null ? monthsToDl - sim.months : null;

  const preset = (months: number) => setMonthly(Math.min(sliderMax, up(remain / months)));

  return (
    <Sheet title={`${goal.emoji} ${goal.name} 시뮬레이터`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-neutral-500 tabular-nums">
          현재 {won(goal.saved_amount)} / 목표 {won(goal.target_amount)} · 남은 금액 {won(remain)}
        </p>

        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">매달 저축할 금액</p>
          <input
            className={`${inputCls} text-xl font-bold tabular-nums`}
            inputMode="numeric"
            value={monthly ? monthly.toLocaleString("ko-KR") : ""}
            onChange={(e) => setMonthly(Math.min(99_999_999_999, Number(e.target.value.replace(/\D/g, "")) || 0))}
          />
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={10_000}
            value={Math.min(monthly, sliderMax)}
            onChange={(e) => setMonthly(Number(e.target.value))}
            className="mt-3 w-full accent-indigo-600"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {needMonthly !== null && remain > 0 && (
              <button
                onClick={() => setMonthly(Math.min(sliderMax, needMonthly))}
                className="h-9 rounded-full bg-indigo-50 px-3 text-sm font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                기한에 맞추기 ({won(needMonthly)})
              </button>
            )}
            {[6, 12, 24].map((m) => (
              <button
                key={m}
                onClick={() => preset(m)}
                className="h-9 rounded-full bg-neutral-100 px-3 text-sm font-medium dark:bg-neutral-800"
              >
                {m}개월
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">연 이율 % (예·적금이면 입력, 없으면 0)</p>
          <input
            className={inputCls}
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, "").slice(0, 5))}
          />
        </div>

        <div className="rounded-2xl bg-neutral-50 p-4 dark:bg-neutral-800/50">
          {remain === 0 ? (
            <p className="font-semibold">🎉 이미 목표를 달성했어요</p>
          ) : sim.months === null ? (
            <p className="font-semibold">
              {monthly <= 0 ? "월 저축액을 정해 보세요" : "10년 안에는 달성하기 어려워요. 월 저축액을 늘려 보세요"}
            </p>
          ) : (
            <>
              <p className="text-lg font-extrabold">
                {sim.months}개월 뒤, {finish!.getFullYear()}년 {finish!.getMonth() + 1}월에 달성해요
              </p>
              {gap !== null && (
                <p
                  className={`mt-1 text-sm font-medium ${
                    gap >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {gap > 0
                    ? `기한보다 ${gap}개월 빨라요`
                    : gap === 0
                      ? "기한에 딱 맞아요"
                      : `기한보다 ${-gap}개월 늦어요. 기한에 맞추려면 매달 ${won(needMonthly ?? 0)}이 필요해요`}
                </p>
              )}
            </>
          )}
        </div>

        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sim.data}>
              <XAxis
                dataKey="label"
                tick={{ fill: "#9ca3af", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval={Math.max(0, Math.floor(sim.data.length / 6) - 1)}
              />
              <YAxis hide domain={[0, (max: number) => Math.max(max, goal.target_amount) * 1.08]} />
              <Tooltip
                content={
                  <ChartTip names={{ bal: "예상 저축액", target: "목표" }} title={(l) => String(l ?? "")} />
                }
              />
              <ReferenceLine y={goal.target_amount} stroke="#22c55e" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="bal" stroke="#6366f1" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-neutral-500">
          이율을 입력하면 매달 복리로 불어나는 것으로 계산해요. 세금과 수수료는 반영하지 않아요.
        </p>
      </div>
    </Sheet>
  );
}