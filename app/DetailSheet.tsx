"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ProgressBar, Sheet } from "./ui";
import { ChartTip } from "./ChartTip";
import { Alias, Cat, TX_COLUMNS, Tx, applyAlias, emojiOf, fetchAll, supabase, won } from "./lib";
import { currentYM, periodEnd, periodOf, periodStart, shiftYM, useStartDay } from "./period";
import type { DetailTarget } from "./detail";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-800">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 truncate font-bold tabular-nums">{value}</p>
    </div>
  );
}

export function DetailSheet({
  target,
  cats,
  aliases,
  onClose,
}: {
  target: DetailTarget;
  cats: Cat[];
  aliases: Alias[];
  onClose: () => void;
}) {
  const s = useStartDay();
  const raw = target.kind === "merchant" ? target.name : "";

  // 별칭이 걸리는 가맹점이면 같은 별칭의 가맹점을 모두 묶어서 집계
  const matched = useMemo(() => {
    if (target.kind !== "merchant") return null;
    const hit = aliases
      .filter((a) => raw.toLowerCase().includes(a.keyword.toLowerCase()))
      .sort((a, b) => b.keyword.length - a.keyword.length);
    return hit[0] ?? null;
  }, [target.kind, aliases, raw]);

  const cat = target.kind === "category" ? cats.find((c) => c.id === target.id) : undefined;
  const title =
    target.kind === "merchant"
      ? matched
        ? matched.alias
        : raw
      : `${emojiOf(cat?.name)} ${cat?.name ?? "카테고리"}`;

  const tKey = target.kind === "merchant" ? `m:${target.name}` : `c:${target.id}`;
  const [loaded, setLoaded] = useState<{ key: string; rows: Tx[]; error: string } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cur = currentYM(s);
      const start = periodStart(shiftYM(cur, -11), s);
      const end = periodEnd(cur, s);
      const res = await fetchAll<Tx>((f, t) => {
        let q = supabase
          .from("transactions")
          .select(TX_COLUMNS)
          .is("deleted_at", null)
          .neq("type", "transfer")
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString());
        if (target.kind === "category") q = q.eq("category_id", target.id);
        else if (matched) q = q.ilike("merchant", `%${matched.keyword}%`);
        else q = q.eq("merchant", target.name);
        return q.order("occurred_at", { ascending: false }).order("id").range(f, t);
      });
      if (!alive) return;
      setLoaded({ key: tKey, rows: res.error ? [] : res.data, error: res.error ?? "" });
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tKey, s, matched?.keyword]);

  const ready = loaded?.key === tKey;
  const d = useMemo(() => {
    if (!ready || !loaded) return null;
    const incomeMode =
      target.kind === "category"
        ? cat?.kind === "income"
        : loaded.rows.length > 0 && loaded.rows.every((r) => r.type === "income");
    const rows = loaded.rows.filter((r) => r.type === (incomeMode ? "income" : "expense"));
    const cur = currentYM(s);
    const months = Array.from({ length: 12 }, (_, i) => {
      const ym = shiftYM(cur, i - 11);
      return { y: ym.y, m: ym.m, label: `${ym.m + 1}월`, amount: 0 };
    });
    const byName = new Map<string, number>();
    let total = 0;
    for (const r of rows) {
      total += r.amount;
      const p = periodOf(new Date(r.occurred_at), s);
      const i = months.findIndex((x) => x.y === p.y && x.m === p.m);
      if (i >= 0) months[i].amount += r.amount;
      const nm = applyAlias(r.merchant, aliases);
      byName.set(nm, (byName.get(nm) ?? 0) + r.amount);
    }
    const top = [...byName.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const series = [...rows]
      .sort((a, b) => (a.occurred_at < b.occurred_at ? -1 : 1))
      .slice(-24)
      .map((r, i) => {
        const dt = new Date(r.occurred_at);
        return { i, label: `${dt.getMonth() + 1}/${dt.getDate()}`, amount: Number(r.amount) };
      });
    return {
      incomeMode,
      rows,
      months,
      total,
      count: rows.length,
      avgPerTx: rows.length ? Math.round(total / rows.length) : 0,
      thisMonth: months[11].amount,
      top,
      series,
    };
  }, [ready, loaded, aliases, s, cat?.kind, target.kind]);

  const word = d?.incomeMode ? "수입" : "지출";

  return (
    <Sheet title={title} onClose={onClose}>
      {!ready ? (
        <p className="py-10 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : loaded?.error ? (
        <p className="py-10 text-center text-sm text-neutral-500">
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </p>
      ) : !d || d.count === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">최근 12개월 동안 내역이 없어요</p>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            <Tile label={`최근 12개월 ${word}`} value={won(d.total)} />
            <Tile label={`이번 기간 ${word}`} value={won(d.thisMonth)} />
            <Tile label="횟수" value={`${d.count}회`} />
            <Tile label="건당 평균" value={won(d.avgPerTx)} />
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">월별 추이</p>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.months}>
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#9ca3af", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    interval={1}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "rgba(128,128,128,0.12)" }}
                    content={<ChartTip names={{ amount: word }} zeroText={`${word} 없음`} />}
                  />
                  <Bar dataKey="amount" radius={[5, 5, 5, 5]}>
                    {d.months.map((m, i) => (
                      <Cell key={`${m.y}-${m.m}`} fill={i === 11 ? "#6366f1" : "#a5b4fc"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {target.kind === "merchant" && d.series.length >= 3 && (
            <div>
              <p className="mb-2 text-sm font-semibold">건당 금액 추이</p>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={d.series}>
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#9ca3af", fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                      interval={Math.max(0, Math.floor(d.series.length / 5) - 1)}
                    />
                    <YAxis hide domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTip names={{ amount: "결제 금액" }} title={(l) => String(l ?? "")} />} />
                    <Line type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              {(() => {
                const a = d.series[0].amount;
                const b = d.series[d.series.length - 1].amount;
                const diff = b - a;
                return (
                  <p
                    className={`mt-1 text-sm ${diff > 0 ? "text-amber-600 dark:text-amber-400" : "text-neutral-500"
                      }`}
                  >
                    처음 {won(a)} → 최근 {won(b)}
                    {diff !== 0 && a > 0 && ` (${diff > 0 ? "+" : ""}${Math.round((diff / a) * 100)}%)`}
                  </p>
                );
              })()}
            </div>
          )}
          {target.kind === "category" && d.top.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">가맹점 순위</p>
              <ul className="space-y-3">
                {d.top.map(([name, sum]) => (
                  <li key={name}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{name}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{won(sum)}</span>
                    </div>
                    <ProgressBar value={sum} max={d.top[0][1]} color={cat?.color ?? "#6366f1"} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <p className="mb-1 text-sm font-semibold">최근 내역</p>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {d.rows.slice(0, 8).map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-12 shrink-0 text-xs text-neutral-500 tabular-nums">
                    {new Date(r.occurred_at).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{applyAlias(r.merchant, aliases)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{won(r.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Sheet>
  );
}