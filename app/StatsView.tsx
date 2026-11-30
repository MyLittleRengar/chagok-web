"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge, ProgressBar, card } from "./ui";
import { AnnualView } from "./AnnualView";
import { Cat, Stats, Tx, YM, cardLabel, emojiOf, fetchAll, supabase, won } from "./lib";
import { periodEnd, periodOf, periodStart, shiftYM, useStartDay } from "./period";
import { ChartTip } from "./ChartTip";
import { useDetail } from "./detail";
import { MoreStats } from "./MoreStats";
import { AnalysisView } from "./AnalysisView";
import { WrappedView } from "./WrappedView";
import type { DateRange } from "./range";
import { RangeStats } from "./RangeStats";

type Row = { amount: number; type: "expense" | "income" | "transfer"; occurred_at: string };
type Props = { ym: YM; txs: Tx[]; stats: Stats; catMap: Map<string, Cat>; budgets: Record<string, number>; };

function MonthlyStats({ ym, txs, stats, catMap, budgets }: Props) {
  const s = useStartDay();
  const openDetail = useDetail();
  const [rows, setRows] = useState<Row[]>([]);

  // 최근 6개월 데이터 (내역이 바뀔 때마다 다시 불러옴)
  useEffect(() => {
    let alive = true;
    (async () => {
      const start = periodStart(shiftYM(ym, -5), s);
      const end = periodEnd(ym, s);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, type, occurred_at")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      if (res.error) {
        console.error("통계 오류:", res.error);
        return;
      }
      setRows(res.data);
    })();
    return () => {
      alive = false;
    };
  }, [ym, txs, s]);

  const months = useMemo(() => {
    const b = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(ym.y, ym.m - 5 + i, 1);
      return { y: d.getFullYear(), m: d.getMonth(), label: `${d.getMonth() + 1}월`, expense: 0, income: 0 };
    });
    for (const r of rows) {
      const p = periodOf(new Date(r.occurred_at), s);
      const i = b.findIndex((x) => x.y === p.y && x.m === p.m);
      if (i < 0) continue;
      if (r.type === "transfer") continue;
      if (r.type === "income") b[i].income += r.amount;
      else b[i].expense += r.amount;
    }
    return b;
  }, [rows, ym, s]);

  const cur = months[5].expense;
  const prev = months[4].expense;
  const diff = cur - prev;
  const diffPct = prev > 0 ? Math.round((Math.abs(diff) / prev) * 100) : 0;
  const avg6 = Math.round(months.reduce((s, x) => s + x.expense, 0) / 6);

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

  // 결제수단별 지출
  const cards = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    for (const t of txs) {
      if (t.type !== "expense") continue;
      const k = cardLabel(t.card_name);
      const v = m.get(k) ?? { sum: 0, n: 0 };
      v.sum += t.amount;
      v.n += 1;
      m.set(k, v);
    }
    return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.sum - a.sum);
  }, [txs]);

  const maxCat = stats.byCategory[0]?.sum ?? 1;
  const incomeByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of txs) {
      if (t.type !== "income") continue;
      const k = t.category_id ?? "none";
      m.set(k, (m.get(k) ?? 0) + t.amount);
    }
    return [...m.entries()]
      .map(([k, sum]) => {
        const c = k === "none" ? null : catMap.get(k);
        return { key: k, name: c?.name ?? "미분류", color: c?.color ?? "#38bdf8", sum };
      })
      .sort((a, b) => b.sum - a.sum);
  }, [txs, catMap]);

  return (
    <div className="fade-in space-y-4">
      <section className="grid gap-3 sm:grid-cols-2">
        <div className={card}>
          <p className="text-xs text-neutral-500">지난달과 비교</p>
          {prev === 0 ? (
            <p className="mt-2 text-lg font-bold">비교할 지난달 지출이 없어요</p>
          ) : (
            <>
              <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold tabular-nums">
                {diff > 0 ? (
                  <TrendingUp className="text-red-500" size={24} />
                ) : (
                  <TrendingDown className="text-emerald-500" size={24} />
                )}
                {diffPct}% {diff > 0 ? "증가" : "감소"}
              </p>
              <p className="mt-1 text-sm text-neutral-500">
                지난달보다 {won(Math.abs(diff))} {diff > 0 ? "더" : "덜"} 썼어요
              </p>
            </>
          )}
        </div>
        <div className={card}>
          <p className="text-xs text-neutral-500">최근 6개월 평균 지출</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{won(avg6)}</p>
          <p className="mt-1 text-sm text-neutral-500">한 달 평균이에요</p>
        </div>
      </section>

      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">월별 추이</h2>
          <div className="flex gap-3 text-xs text-neutral-500">
            <span className="flex items-center gap-1">
              <i className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-500" />
              지출
            </span>
            <span className="flex items-center gap-1">
              <i className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
              수입
            </span>
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} barGap={4}>
              <XAxis dataKey="label" tick={{ fill: "#9ca3af", fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "rgba(128,128,128,0.12)" }}
                content={<ChartTip names={{ expense: "지출", income: "수입" }} />}
              />
              <Bar dataKey="expense" fill="#6366f1" radius={[6, 6, 6, 6]} />
              <Bar dataKey="income" fill="#38bdf8" radius={[6, 6, 6, 6]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 font-bold">요일별 지출</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "rgba(128,128,128,0.12)" }}
                  content={
                    <ChartTip names={{ amount: "지출" }} zeroText="지출 없음" title={(l) => `${l}요일`} />
                  }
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

        <section className={card}>
          <h2 className="mb-3 font-bold">카테고리 순위</h2>
          {stats.byCategory.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">아직 지출이 없어요</p>
          ) : (
            <ul className="space-y-3.5">
              {stats.byCategory.slice(0, 6).map((c, i) => (
                <li
                  key={c.key}
                  onClick={() => c.key !== "none" && openDetail({ kind: "category", id: c.key })}
                  className={c.key !== "none" ? "cursor-pointer" : ""}
                >
                  <div className="mb-1.5 flex items-center gap-2 text-sm">
                    <span className="w-4 text-xs font-bold text-neutral-400">{i + 1}</span>
                    <span>{emojiOf(c.name)}</span>
                    <span className="flex-1 truncate font-medium">{c.name}</span>
                    <span className="font-semibold tabular-nums">{won(c.sum)}</span>
                  </div>
                  <ProgressBar value={c.sum} max={maxCat} color={c.color} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <MoreStats ym={ym} txs={txs} stats={stats} budgets={budgets} months={months} />

      {incomeByCat.length > 0 && (
        <section className={card}>
          <h2 className="mb-3 font-bold">수입 카테고리</h2>
          <ul className="space-y-3.5">
            {incomeByCat.map((c) => (
              <li key={c.key}>
                <div className="mb-1.5 flex items-center gap-2 text-sm">
                  <Badge emoji={c.name === "미분류" ? "💰" : emojiOf(c.name)} color={c.color} size={30} />
                  <span className="flex-1 truncate font-medium">{c.name}</span>
                  <span className="font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    +{won(c.sum)}
                  </span>
                </div>
                <ProgressBar value={c.sum} max={incomeByCat[0].sum} color={c.color} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <h2 className="mb-3 font-bold">결제수단별 지출</h2>
        {cards.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">아직 지출이 없어요</p>
        ) : (
          <ul className="space-y-3.5">
            {cards.map((c) => (
              <li key={c.name}>
                <div className="mb-1.5 flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate font-medium">{c.name}</span>
                  <span className="text-xs text-neutral-500">{c.n}건</span>
                  <span className="w-24 text-right font-semibold tabular-nums">{won(c.sum)}</span>
                </div>
                <ProgressBar value={c.sum} max={cards[0].sum} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">가장 큰 지출 TOP 5</h2>
        {top5.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">아직 지출이 없어요</p>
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
                    <p className="truncate font-medium">{t.merchant}</p>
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

type ViewProps = Props & { range: DateRange | null; rangeTxs: Tx[]; rangeStats: Stats };

export function StatsView(props: ViewProps) {
  const [mode, setMode] = useState<"month" | "year" | "analysis" | "wrapped">("month");
  const inRange = !!props.range && props.range.mode !== "month";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 rounded-2xl bg-white p-1 ring-1 ring-black/5 sm:max-w-md dark:bg-neutral-900 dark:ring-white/10">
        {(
          [
            { id: "month", label: inRange ? "기간" : "월간" },
            { id: "year", label: "연간" },
            { id: "analysis", label: "분석" },
            { id: "wrapped", label: "결산" },
          ] as const
        ).map((o) => (
          <button
            key={o.id}
            onClick={() => setMode(o.id)}
            className={`h-10 rounded-xl text-sm font-semibold transition ${
              mode === o.id ? "bg-indigo-600 text-white" : "text-neutral-500"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {mode === "month" ? (
        inRange && props.range ? (
          <RangeStats range={props.range} txs={props.rangeTxs} stats={props.rangeStats} catMap={props.catMap} />
        ) : (
          <MonthlyStats {...props} />
        )
      ) : (
        <>
          {inRange && (
            <p className="rounded-2xl bg-neutral-100 px-4 py-3 text-sm text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              연간·분석·결산은 월 단위로 보여줘요. 지금은 {props.ym.y}년 {props.ym.m + 1}월 기준이에요. 상단에서 기간을
              &lsquo;월&rsquo;로 바꾸면 달을 옮길 수 있어요.
            </p>
          )}
          {mode === "year" ? (
            <AnnualView ym={props.ym} catMap={props.catMap} />
          ) : mode === "analysis" ? (
            <AnalysisView
              ym={props.ym}
              txs={props.txs}
              stats={props.stats}
              catMap={props.catMap}
              budgets={props.budgets}
            />
          ) : (
            <WrappedView initialYear={props.ym.y} catMap={props.catMap} />
          )}
        </>
      )}
    </div>
  );
}