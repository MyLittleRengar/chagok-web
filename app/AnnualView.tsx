"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { Badge, ProgressBar, card } from "./ui";
import { Cat, YM, emojiOf, fetchAll, supabase, won } from "./lib";
import { currentYM, periodEnd, periodOf, periodStart, useStartDay } from "./period";
import { ChartTip } from "./ChartTip";

type Row = {
  amount: number;
  type: "expense" | "income" | "transfer";
  occurred_at: string;
  category_id: string | null;
};

export function AnnualView({ ym, catMap }: { ym: YM; catMap: Map<string, Cat> }) {
  const s = useStartDay();
  const [year, setYear] = useState(ym.y);
  const [loaded, setLoaded] = useState<{ key: string; rows: Row[]; error: string } | null>(null);
  const now = useMemo(() => currentYM(s), [s]);
  const key = `${s}-${year}`;

  // 선택한 해와 그 전 해 데이터를 함께 불러옴 (월 시작일 기준의 기간으로 묶음)
  useEffect(() => {
    let alive = true;
    (async () => {
      const start = periodStart({ y: year - 1, m: 0 }, s);
      const end = periodEnd({ y: year, m: 11 }, s);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, type, occurred_at, category_id")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setLoaded({ key, rows: res.error ? [] : res.data, error: res.error ?? "" });
    })();
    return () => {
      alive = false;
    };
  }, [year, s, key]);

  const loading = loaded?.key !== key;
  const rows = useMemo(() => (loaded?.key === key ? loaded.rows : []), [loaded, key]);

  const d = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => ({
      label: String(i + 1),
      cur: 0,
      prev: 0,
    }));
    const catSum = new Map<string, number>();
    let income = 0;
    for (const r of rows) {
      if (r.type === "transfer") continue;
      const p = periodOf(new Date(r.occurred_at), s);
      if (r.type === "income") {
        if (p.y === year) income += r.amount;
        continue;
      }
      if (p.y === year) {
        months[p.m].cur += r.amount;
        const k = r.category_id ?? "none";
        catSum.set(k, (catSum.get(k) ?? 0) + r.amount);
      } else if (p.y === year - 1) {
        months[p.m].prev += r.amount;
      }
    }
    const expense = months.reduce((sum, m) => sum + m.cur, 0);
    const prevExpense = months.reduce((sum, m) => sum + m.prev, 0);
    const lastMonth = year === now.y ? now.m : 11;
    const active = months.slice(0, lastMonth + 1).filter((m) => m.cur > 0);
    const most = active.length ? active.reduce((a, b) => (b.cur > a.cur ? b : a)) : null;
    const least = active.length ? active.reduce((a, b) => (b.cur < a.cur ? b : a)) : null;
    const cats = [...catSum.entries()]
      .map(([k, sum]) => {
        const c = k === "none" ? null : catMap.get(k);
        return { key: k, name: c?.name ?? "미분류", color: c?.color ?? "#9ca3af", sum };
      })
      .sort((a, b) => b.sum - a.sum)
      .slice(0, 6);
    return {
      months,
      expense,
      income,
      prevExpense,
      avg: Math.round(expense / (lastMonth + 1)),
      most,
      least,
      cats,
    };
  }, [rows, year, now, s, catMap]);

  const diff = d.expense - d.prevExpense;
  const diffPct = d.prevExpense > 0 ? Math.round((Math.abs(diff) / d.prevExpense) * 100) : 0;
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-center">
        <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <button className={btn} onClick={() => setYear(year - 1)} aria-label="이전 해">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-20 px-1 text-center text-sm font-semibold tabular-nums">{year}년</span>
          <button
            className={btn}
            disabled={year >= now.y}
            onClick={() => setYear(year + 1)}
            aria-label="다음 해"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`${card} py-16 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : loaded?.error ? (
        <div className={`${card} py-16 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">연간 지출</p>
              <p className="mt-1 truncate text-lg font-bold tabular-nums">{won(d.expense)}</p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">연간 수입</p>
              <p className="mt-1 truncate text-lg font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {won(d.income)}
              </p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">월평균 지출</p>
              <p className="mt-1 truncate text-lg font-bold tabular-nums">{won(d.avg)}</p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">작년 대비</p>
              {d.prevExpense === 0 ? (
                <p className="mt-1 text-lg font-bold">-</p>
              ) : (
                <p className="mt-1 flex items-center gap-1 text-lg font-bold tabular-nums">
                  {diff > 0 ? (
                    <TrendingUp size={18} className="text-red-500" />
                  ) : (
                    <TrendingDown size={18} className="text-emerald-500" />
                  )}
                  {diffPct}% {diff > 0 ? "증가" : "감소"}
                </p>
              )}
            </div>
          </section>

          <section className={card}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">월별 지출 비교</h2>
              <div className="flex gap-3 text-xs text-neutral-500">
                <span className="flex items-center gap-1">
                  <i className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  {year}년
                </span>
                <span className="flex items-center gap-1">
                  <i className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-200" />
                  {year - 1}년
                </span>
              </div>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.months} barGap={2}>
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#9ca3af", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "rgba(128,128,128,0.12)" }}
                    content={
                      <ChartTip
                        names={{ prev: `${year - 1}년`, cur: `${year}년` }}
                        title={(l) => `${l}월`}
                      />
                    }
                  />
                  <Bar dataKey="prev" name={`${year - 1}년`} fill="#c7d2fe" radius={[4, 4, 4, 4]} />
                  <Bar dataKey="cur" name={`${year}년`} fill="#6366f1" radius={[4, 4, 4, 4]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-1 text-center text-xs text-neutral-400">가로축은 월(1~12)이에요</p>
          </section>

          {(d.most || d.least) && (
            <section className="grid grid-cols-2 gap-3">
              <div className={`${card} p-4`}>
                <p className="text-xs text-neutral-500">가장 많이 쓴 달</p>
                <p className="mt-1 text-lg font-bold">{d.most ? `${d.most.label}월` : "-"}</p>
                <p className="text-sm text-neutral-500 tabular-nums">{d.most ? won(d.most.cur) : ""}</p>
              </div>
              <div className={`${card} p-4`}>
                <p className="text-xs text-neutral-500">가장 적게 쓴 달</p>
                <p className="mt-1 text-lg font-bold">{d.least ? `${d.least.label}월` : "-"}</p>
                <p className="text-sm text-neutral-500 tabular-nums">{d.least ? won(d.least.cur) : ""}</p>
              </div>
            </section>
          )}

          <section className={card}>
            <h2 className="mb-3 font-bold">{year}년 카테고리 순위</h2>
            {d.cats.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-500">이 해의 지출이 없어요</p>
            ) : (
              <ul className="space-y-3.5">
                {d.cats.map((c, i) => (
                  <li key={c.key}>
                    <div className="mb-1.5 flex items-center gap-2 text-sm">
                      <span className="w-4 text-xs font-bold text-neutral-400">{i + 1}</span>
                      <Badge emoji={emojiOf(c.name)} color={c.color} size={30} />
                      <span className="flex-1 truncate font-medium">{c.name}</span>
                      <span className="font-semibold tabular-nums">{won(c.sum)}</span>
                    </div>
                    <ProgressBar value={c.sum} max={d.cats[0].sum} color={c.color} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}