"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge, ProgressBar, card } from "./ui";
import { ChartTip } from "./ChartTip";
import { Cat, Stats, Tx, applyAlias, emojiOf, fetchAll, supabase, won } from "./lib";
import { useDetail } from "./detail";
import { useAliases } from "./alias";
import { DateRange, addDays, dayStart, diffDays } from "./range";

type Prev = { key: string; expense: number; income: number; error: boolean };

export function RangeStats({
  range,
  txs,
  stats,
  catMap,
}: {
  range: DateRange;
  txs: Tx[];
  stats: Stats;
  catMap: Map<string, Cat>;
}) {
  const openDetail = useDetail();
  const aliases = useAliases();
  const key = `${range.start.getTime()}-${range.end.getTime()}`;
  const elapsed = Math.max(1, stats.isCurrent ? stats.todayDay : range.days);
  const [prev, setPrev] = useState<Prev | null>(null);

  // 직전의 같은 길이 기간 (진행 중이면 같은 시점까지만)
  useEffect(() => {
    let alive = true;
    (async () => {
      const pStart = addDays(range.start, -range.days);
      const res = await fetchAll<{ amount: number; type: string; occurred_at: string }>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, type, occurred_at")
          .is("deleted_at", null)
          .neq("type", "transfer")
          .gte("occurred_at", pStart.toISOString())
          .lt("occurred_at", range.start.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      if (res.error) return setPrev({ key, expense: 0, income: 0, error: true });
      let e = 0;
      let i = 0;
      for (const r of res.data) {
        if (diffDays(pStart, dayStart(new Date(r.occurred_at))) >= elapsed) continue;
        if (r.type === "income") i += Number(r.amount);
        else e += Number(r.amount);
      }
      setPrev({ key, expense: e, income: i, error: false });
    })();
    return () => {
      alive = false;
    };
  }, [key, range, elapsed]);

  const week = useMemo(() => {
    const a = [0, 0, 0, 0, 0, 0, 0];
    for (const t of txs) if (t.type === "expense") a[new Date(t.occurred_at).getDay()] += t.amount;
    return ["일", "월", "화", "수", "목", "금", "토"].map((name, i) => ({ name, amount: a[i] }));
  }, [txs]);
  const maxDay = Math.max(...week.map((w) => w.amount));

  const top5 = useMemo(
    () =>
      txs
        .filter((t) => t.type === "expense")
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5),
    [txs]
  );

  const ready = prev?.key === key;
  const diff = ready && !prev.error ? stats.expense - prev.expense : 0;
  const pct = ready && prev.expense > 0 ? Math.round((Math.abs(diff) / prev.expense) * 100) : 0;
  const avg = Math.round(stats.expense / elapsed);
  const maxCat = stats.byCategory[0]?.sum ?? 1;
  const interval = range.days > 60 ? Math.floor(range.days / 8) : range.days > 14 ? 4 : 0;

  return (
    <div className="fade-in space-y-4">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={`${card} p-4`}>
          <p className="text-xs text-neutral-500">지출</p>
          <p className="mt-1 truncate text-lg font-extrabold tabular-nums">{won(stats.expense)}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-xs text-neutral-500">수입</p>
          <p className="mt-1 truncate text-lg font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
            {won(stats.income)}
          </p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-xs text-neutral-500">일 평균 지출</p>
          <p className="mt-1 truncate text-lg font-extrabold tabular-nums">{won(avg)}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-xs text-neutral-500">거래 건수</p>
          <p className="mt-1 truncate text-lg font-extrabold tabular-nums">{txs.length}건</p>
        </div>
      </section>

      <section className={card}>
        <p className="text-xs text-neutral-500">
          직전 {range.days}일{stats.isCurrent ? "의 같은 시점" : ""}과 비교
        </p>
        {!ready ? (
          <p className="mt-2 text-sm text-neutral-500">계산 중...</p>
        ) : prev.error ? (
          <p className="mt-2 text-sm text-neutral-500">불러오지 못했어요</p>
        ) : prev.expense === 0 ? (
          <p className="mt-2 text-lg font-bold">비교할 지난 기록이 없어요</p>
        ) : (
          <>
            <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold tabular-nums">
              {diff > 0 ? (
                <TrendingUp className="text-red-500" size={24} />
              ) : (
                <TrendingDown className="text-emerald-500" size={24} />
              )}
              {pct}% {diff > 0 ? "증가" : "감소"}
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              직전 기간({won(prev.expense)})보다 {won(Math.abs(diff))} {diff > 0 ? "더" : "덜"} 썼어요
            </p>
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-3 font-bold">일별 지출</h2>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.daily}>
              <XAxis
                dataKey="day"
                tick={{ fill: "#9ca3af", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval={interval}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "rgba(128,128,128,0.12)" }}
                content={
                  <ChartTip
                    names={{ amount: "지출" }}
                    zeroText="지출 없음"
                    title={(_l, row) =>
                      new Date(Number(row?.date ?? 0)).toLocaleDateString("ko-KR", {
                        month: "long",
                        day: "numeric",
                        weekday: "short",
                      })
                    }
                  />
                }
              />
              <Bar dataKey="amount" radius={[5, 5, 5, 5]}>
                {stats.daily.map((d) => (
                  <Cell key={d.idx} fill={stats.isCurrent && d.idx === stats.todayDay - 1 ? "#6366f1" : "#a5b4fc"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className={card}>
          <h2 className="mb-3 font-bold">카테고리 순위</h2>
          {stats.byCategory.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">이 기간에 지출이 없어요</p>
          ) : (
            <ul className="space-y-3.5">
              {stats.byCategory.slice(0, 8).map((c, i) => (
                <li
                  key={c.key}
                  onClick={() => c.key !== "none" && openDetail({ kind: "category", id: c.key })}
                  className={c.key !== "none" ? "cursor-pointer" : ""}
                >
                  <div className="mb-1.5 flex items-center gap-2 text-sm">
                    <span className="w-4 text-xs font-bold text-neutral-400">{i + 1}</span>
                    <span>{emojiOf(c.name)}</span>
                    <span className="flex-1 truncate font-medium">{c.name}</span>
                    <span className="text-xs text-neutral-500">
                      {stats.expense > 0 ? Math.round((c.sum / stats.expense) * 100) : 0}%
                    </span>
                    <span className="w-24 text-right font-semibold tabular-nums">{won(c.sum)}</span>
                  </div>
                  <ProgressBar value={c.sum} max={maxCat} color={c.color} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="mb-3 font-bold">요일별 지출</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "rgba(128,128,128,0.12)" }}
                  content={<ChartTip names={{ amount: "지출" }} zeroText="지출 없음" title={(l) => `${l}요일`} />}
                />
                <Bar dataKey="amount" radius={[6, 6, 6, 6]}>
                  {week.map((w) => (
                    <Cell key={w.name} fill={w.amount > 0 && w.amount === maxDay ? "#6366f1" : "#c7d2fe"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className={card}>
        <h2 className="mb-2 font-bold">가장 큰 지출 TOP 5</h2>
        {top5.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">이 기간에 지출이 없어요</p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {top5.map((t) => {
              const c = t.category_id ? catMap.get(t.category_id) : undefined;
              return (
                <li
                  key={t.id}
                  onClick={() => openDetail({ kind: "merchant", name: t.merchant })}
                  className="flex cursor-pointer items-center gap-3 py-3"
                >
                  <Badge emoji={emojiOf(c?.name)} color={c?.color ?? "#9ca3af"} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{applyAlias(t.merchant, aliases)}</p>
                    <p className="text-xs text-neutral-500">
                      {new Date(t.occurred_at).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{won(t.amount)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}