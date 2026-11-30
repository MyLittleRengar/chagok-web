"use client";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { Badge, card, gradient } from "./ui";
import { TxRow } from "./TxRow";
import { ChartTip } from "./ChartTip";
import { NoteCard } from "./NoteCard";
import { Cat, Stats, Tx, TxFilter, YM, emojiOf, short, won } from "./lib";
import { dateOfIndex, useStartDay } from "./period";
import { useDetail } from "./detail";
import type { HomeCardId, HomeLayout } from "./homecards";
import type { DateRange } from "./range";

type Props = {
  ym: YM;
  stats: Stats;
  txs: Tx[];
  cats: Cat[];
  catMap: Map<string, Cat>;
  budgets: Record<string, number>;
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void;
  goTx: (f: TxFilter) => void;
  goBudget: () => void;
  insight?: ReactNode;
  layout: HomeLayout;
  range?: DateRange | null;
};

export function HomeView({
  ym,
  stats,
  txs,
  cats,
  catMap,
  budgets,
  onOpen,
  onCat,
  goTx,
  goBudget,
  insight,
  layout,
  range,
}: Props) {
  const s = useStartDay();
  const openDetail = useDetail();
  const isMonth = !range || range.mode === "month";
  const { expense, income, daily, byCategory, isCurrent, todayDay, daysInMonth, uncatCount } = stats;
  const totalBudget = budgets["total"] ?? 0;
  const pct = totalBudget > 0 ? Math.round((expense / totalBudget) * 100) : 0;
  const avg = Math.round(expense / Math.max(1, isCurrent ? todayDay : daysInMonth));
  const biggest = txs.filter((t) => t.type === "expense").sort((a, b) => b.amount - a.amount)[0];
  const topCat = byCategory[0];
  const leftDays = daysInMonth - todayDay + 1;
  const perDay =
    totalBudget > 0
      ? Math.floor((totalBudget - (expense - stats.todaySpent)) / Math.max(1, leftDays))
      : 0;
  const todayLeft = perDay - stats.todaySpent;

  const visible = layout.order.filter((id) => !layout.hidden.includes(id));
  const showRecent = visible.includes("recent");

  const recentBody = (
    <>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">최근 내역</h2>
        <button
          onClick={() => goTx("all")}
          className="flex items-center text-sm text-indigo-600 dark:text-indigo-400"
        >
          전체 보기 <ChevronRight size={16} />
        </button>
      </div>
      {txs.length === 0 ? (
        <div className="py-10 text-center text-neutral-500">
          <p className="text-3xl">🪙</p>
          <p className="mt-2 text-sm">이 달의 거래 내역이 없어요</p>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
          {txs.slice(0, 8).map((t) => (
            <TxRow
              key={t.id}
              tx={t}
              cat={t.category_id ? catMap.get(t.category_id) : undefined}
              cats={cats}
              onOpen={onOpen}
              onCat={onCat}
            />
          ))}
        </ul>
      )}
    </>
  );

  const render = (id: HomeCardId): ReactNode => {
    switch (id) {
      case "insight":
        return insight ? (
          <div key={id} className="lg:col-span-2">
            {insight}
          </div>
        ) : null;

      case "note":
        return isMonth ? (
          <div key={id} className="lg:col-span-2">
            <NoteCard ym={ym} />
          </div>
        ) : null;

      case "mini":
        return (
          <section key={id} className="grid grid-cols-3 gap-3 lg:col-span-2">
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">일 평균</p>
              <p className="mt-1 truncate text-base font-bold tabular-nums sm:text-lg">{won(avg)}</p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">최다 카테고리</p>
              <p className="mt-1 truncate text-base font-bold sm:text-lg">
                {topCat ? `${emojiOf(topCat.name)} ${topCat.name}` : "-"}
              </p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs text-neutral-500">최대 지출</p>
              <p className="mt-1 truncate text-base font-bold tabular-nums sm:text-lg">
                {biggest ? short(biggest.amount) + (short(biggest.amount) === "•••" ? "" : "원") : "-"}
              </p>
            </div>
          </section>
        );

      case "category":
        return (
          <section key={id} className={card}>
            <h2 className="font-bold">카테고리</h2>
            {byCategory.length === 0 ? (
              <p className="py-10 text-center text-sm text-neutral-500">아직 지출이 없어요</p>
            ) : (
              <>
                <div className="relative mx-auto my-4 h-44 w-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={byCategory}
                        dataKey="sum"
                        nameKey="name"
                        innerRadius="68%"
                        outerRadius="100%"
                        paddingAngle={byCategory.length > 1 ? 3 : 0}
                        cornerRadius={6}
                        stroke="none"
                      >
                        {byCategory.map((c) => (
                          <Cell key={c.key} fill={c.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xs text-neutral-500">지출</span>
                    <span className="text-lg font-bold tabular-nums">{short(expense)}</span>
                  </div>
                </div>
                <ul className="space-y-2.5">
                  {byCategory.slice(0, 6).map((c) => (
                    <li
                      key={c.key}
                      onClick={() => c.key !== "none" && openDetail({ kind: "category", id: c.key })}
                      className={`flex items-center gap-3 text-sm ${c.key !== "none" ? "cursor-pointer" : ""}`}
                    >
                      <Badge emoji={emojiOf(c.name)} color={c.color} size={36} />
                      <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                      <span className="shrink-0 text-xs text-neutral-500">
                        {expense > 0 ? Math.round((c.sum / expense) * 100) : 0}%
                      </span>
                      <span className="w-24 shrink-0 text-right font-semibold tabular-nums">
                        {won(c.sum)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        );

      case "daily":
        return (
          <section key={id} className={card}>
            <h2 className="mb-3 font-bold">일별 지출</h2>
            <div className="h-52 lg:h-full lg:min-h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily}>
                  <XAxis
                    dataKey="day"
                    tick={{ fill: "#9ca3af", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    interval={4}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "rgba(128,128,128,0.12)" }}
                    content={
                      <ChartTip
                        names={{ amount: "지출" }}
                        zeroText="지출 없음"
                        title={(_l, row) =>
                          (row?.date
                            ? new Date(Number(row.date))
                            : dateOfIndex(ym, s, Number(row?.idx ?? 0))
                          ).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" })
                        }
                      />
                    }
                  />
                  <Bar dataKey="amount" radius={[6, 6, 6, 6]}>
                    {daily.map((d) => (
                      <Cell
                        key={d.idx}
                        fill={isCurrent && d.idx === todayDay - 1 ? "#6366f1" : "#a5b4fc"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        );

      case "recent":
        return (
          <section key={id} className={`${card} lg:col-span-2 2xl:hidden`}>
            {recentBody}
          </section>
        );
    }
  };

  return (
    <div className="fade-in grid gap-4 2xl:grid-cols-[minmax(0,1fr)_420px] 2xl:items-start">
      <div className="min-w-0 space-y-4">
        {/* 요약 카드 */}
        <section
          className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-indigo-500/25"
          style={{ backgroundImage: gradient }}
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <p className="relative text-sm text-white/80">
            {isMonth ? `${ym.m + 1}월` : range!.label} 총 지출
          </p>
          <p className="relative mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
            {won(expense)}
          </p>
          <div className="relative mt-4 flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full bg-white/20 px-3 py-1.5">수입 +{won(income)}</span>
            <span className="rounded-full bg-white/20 px-3 py-1.5">{txs.length}건</span>
          </div>
          {totalBudget > 0 && (
            <button onClick={goBudget} className="relative mt-5 block w-full text-left">
              <div className="mb-1.5 flex justify-between text-xs text-white/85">
                <span>월 예산 {won(totalBudget)}</span>
                <span>{pct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/25">
                <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
            </button>
          )}
          {totalBudget > 0 && isCurrent && (
            <div className="relative mt-4 rounded-2xl bg-white/15 px-4 py-3">
              <p className="text-xs text-white/80">오늘 쓸 수 있는 금액</p>
              {perDay > 0 ? (
                <>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums">
                    {todayLeft >= 0 ? won(todayLeft) : `${won(-todayLeft)} 초과`}
                  </p>
                  <p className="mt-0.5 text-xs text-white/75">
                    하루 권장 {won(perDay)} · 오늘 {won(stats.todaySpent)} 사용
                  </p>
                </>
              ) : (
                <p className="mt-0.5 text-sm font-semibold">이번 달 예산을 모두 사용했어요</p>
              )}
            </div>
          )}
        </section>

        {/* 미분류 알림 */}
        {uncatCount > 0 && (
          <button
            onClick={() => goTx("uncat")}
            className="flex w-full items-center gap-3 rounded-2xl bg-amber-50 p-4 text-left text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20"
          >
            <TriangleAlert size={20} className="shrink-0" />
            <span className="flex-1 text-sm font-medium">
              분류하지 않은 지출이 {uncatCount}건 있어요
            </span>
            <ChevronRight size={18} />
          </button>
        )}

        {/* 편집 가능한 카드들 (설정에서 켜고 끄고 순서 변경) */}
        <div className="grid gap-4 lg:grid-cols-2">{visible.map((id) => render(id))}</div>
      </div>

      {/* 최근 내역 (넓은 화면에서는 오른쪽에 고정) */}
      {showRecent && (
        <section className={`${card} hidden 2xl:sticky 2xl:top-24 2xl:block`}>{recentBody}</section>
      )}
    </div>
  );
}