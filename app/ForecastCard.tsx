"use client";
import { useEffect, useMemo, useState } from "react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { card } from "./ui";
import { ChartTip } from "./ChartTip";
import { Stats, YM, fetchAll, supabase, won } from "./lib";
import { dayIndex, periodDays, periodEnd, periodStart, shiftYM, useStartDay } from "./period";

type Row = { amount: number; occurred_at: string };

export function ForecastCard({
  ym,
  stats,
  totalBudget,
}: {
  ym: YM;
  stats: Stats;
  totalBudget: number;
}) {
  const s = useStartDay();
  const key = `${s}-${ym.y}-${ym.m}`;
  const [loaded, setLoaded] = useState<{ key: string; rows: Row[] } | null>(null);

  // 지난 3개 기간의 지출
  useEffect(() => {
    if (!stats.isCurrent) return;
    let alive = true;
    (async () => {
      const start = periodStart(shiftYM(ym, -3), s);
      const end = periodStart(ym, s);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, occurred_at")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setLoaded({ key, rows: res.error ? [] : res.data });
    })();
    return () => {
      alive = false;
    };
  }, [ym, s, key, stats.isCurrent]);

  const ready = loaded?.key === key;

  const model = useMemo(() => {
    if (!stats.isCurrent || stats.daily.length === 0) return null;
    const days = stats.daily.length;
    const ti = Math.min(days - 1, Math.max(0, stats.todayDay - 1));
    let cum = 0;
    const actual = stats.daily.map((d, i) => {
      cum += d.amount;
      return i <= ti ? cum : null;
    });
    const spent = actual[ti] ?? 0;

    // 지난 기간들이 같은 시점 이후에 더 쓴 금액
    const remains: number[] = [];
    if (loaded && loaded.key === key) {
      for (let p = 1; p <= 3; p++) {
        const pv = shiftYM(ym, -p);
        const pd = periodDays(pv, s);
        const arr = new Array<number>(pd).fill(0);
        const a = periodStart(pv, s).getTime();
        const b = periodEnd(pv, s).getTime();
        let tot = 0;
        for (const r of loaded.rows) {
          const dt = new Date(r.occurred_at);
          const t = dt.getTime();
          if (t < a || t >= b) continue;
          const i = dayIndex(dt, pv, s);
          if (i >= 0 && i < pd) {
            arr[i] += Number(r.amount);
            tot += Number(r.amount);
          }
        }
        if (tot <= 0) continue;
        let c = 0;
        for (let i = 0; i <= Math.min(ti, pd - 1); i++) c += arr[i];
        remains.push(Math.max(0, tot - c));
      }
    }

    let mid: number;
    let lo: number;
    let hi: number;
    let basis: "history" | "pace";
    if (remains.length >= 2) {
      const sorted = [...remains].sort((x, y) => x - y);
      const n = sorted.length;
      const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      lo = spent + sorted[0];
      hi = spent + sorted[n - 1];
      mid = Math.round(spent + med);
      basis = "history";
    } else {
      mid = Math.round((spent / (ti + 1)) * days);
      lo = Math.max(spent, Math.round(mid * 0.85));
      hi = Math.round(mid * 1.15);
      basis = "pace";
    }
    lo = Math.round(Math.min(lo, mid));
    hi = Math.round(Math.max(hi, mid));

    const span = days - 1 - ti;
    const at = (target: number, i: number) =>
      i < ti ? null : span <= 0 ? target : Math.round(spent + ((target - spent) * (i - ti)) / span);
    const rows = actual.map((a, i) => ({
      idx: i,
      day: stats.daily[i].day,
      actual: a,
      mid: at(mid, i),
      lo: at(lo, i),
      hi: at(hi, i),
    }));
    return { rows, spent, mid, lo, hi, basis, n: remains.length };
  }, [stats, loaded, key, ym, s]);

  if (!stats.isCurrent) {
    return (
      <section className={card}>
        <h2 className="font-bold">월말 지출 예측</h2>
        <p className="py-8 text-center text-sm text-neutral-500">진행 중인 기간에서만 예측해요</p>
      </section>
    );
  }

  return (
    <section className={card}>
      <h2 className="font-bold">월말 지출 예측</h2>
      {!ready || !model ? (
        <p className="py-10 text-center text-sm text-neutral-500">계산 중...</p>
      ) : (
        <>
          <p className="mt-3 text-3xl font-extrabold tabular-nums">
            {won(model.mid)}
            <span className="ml-2 text-sm font-medium text-neutral-500">예상</span>
          </p>
          <p className="mt-1 text-sm text-neutral-500 tabular-nums">
            범위 {won(model.lo)} ~ {won(model.hi)}
          </p>

          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={model.rows}>
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#9ca3af", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis hide domain={[0, (max: number) => Math.max(max, totalBudget) * 1.08]} />
                <Tooltip
                  content={
                    <ChartTip
                      names={{ actual: "누적 지출", mid: "예상", lo: "낮은 예상", hi: "높은 예상" }}
                      title={(_l, row) => `${Number(row?.idx ?? 0) + 1}일째`}
                    />
                  }
                />
                {totalBudget > 0 && <ReferenceLine y={totalBudget} stroke="#ef4444" strokeDasharray="4 4" />}
                <Line type="monotone" dataKey="hi" stroke="#9ca3af" strokeDasharray="3 4" dot={false} strokeWidth={1.5} />
                <Line type="monotone" dataKey="lo" stroke="#9ca3af" strokeDasharray="3 4" dot={false} strokeWidth={1.5} />
                <Line type="monotone" dataKey="mid" stroke="#6366f1" strokeDasharray="6 5" dot={false} strokeWidth={2.5} />
                <Line type="monotone" dataKey="actual" stroke="#6366f1" dot={false} strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-indigo-500" />누적 지출</span>
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dashed border-indigo-500" />예상</span>
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dotted border-neutral-400" />예상 범위</span>
            {totalBudget > 0 && (
              <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-red-500" />월 예산</span>
            )}
          </div>

          {totalBudget > 0 && (
            <p
              className={`mt-3 rounded-xl px-3 py-2 text-sm ${
                model.mid > totalBudget
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
              }`}
            >
              {model.mid > totalBudget
                ? `이 속도면 예산보다 약 ${won(model.mid - totalBudget)} 많아져요`
                : `이 속도면 예산 안에서 약 ${won(totalBudget - model.mid)} 남겨요`}
            </p>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            {model.basis === "history"
              ? `지난 ${model.n}개 기간이 같은 시점 이후에 쓴 금액을 바탕으로 계산했어요.`
              : "지난 기록이 부족해서 지금까지의 하루 평균으로 계산했어요."}
          </p>
        </>
      )}
    </section>
  );
}