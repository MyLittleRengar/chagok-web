"use client";
import { useEffect, useMemo, useState } from "react";
import { card } from "./ui";
import { Stats, Tx, YM, supabase, won } from "./lib";
import { periodEnd, periodStart, useStartDay } from "./period";
import { clampedDate, daysUntil, dueInPeriod, instLastDue, instNextDue, isPaid } from "./schedule";

type Rec = {
  id: string;
  name: string;
  amount: number;
  type: "expense" | "income";
  day_of_month: number;
  start_month: string;
  active: boolean;
};
type Inst = {
  id: string;
  name: string;
  kind: "installment" | "loan";
  monthly_amount: number;
  total_months: number;
  paid_count: number;
  day_of_month: number;
  start_month: string;
};
type Item = {
  key: string;
  date: Date;
  name: string;
  amount: number;
  type: "expense" | "income";
  tag: string;
  status: "paid" | "pending" | "late";
};

export function CashflowView({
  ym,
  stats,
  txs,
  totalBudget,
}: {
  ym: YM;
  stats: Stats;
  txs: Tx[];
  totalBudget: number;
}) {
  const s = useStartDay();
  const [data, setData] = useState<{ recs: Rec[]; insts: Inst[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const [a, b] = await Promise.all([
        supabase.from("recurring").select("id, name, amount, type, day_of_month, start_month, active"),
        supabase
          .from("installments")
          .select("id, name, kind, monthly_amount, total_months, paid_count, day_of_month, start_month"),
      ]);
      if (!alive) return;
      if (a.error || b.error) {
        setError("불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
        setData({ recs: [], insts: [] });
        return;
      }
      setError("");
      setData({
        recs: (a.data ?? []).map((r) => ({ ...(r as Rec), amount: Number(r.amount) })),
        insts: (b.data ?? []).map((r) => ({ ...(r as Inst), monthly_amount: Number(r.monthly_amount) })),
      });
    })();
    return () => {
      alive = false;
    };
  }, [txs]);

  const items = useMemo<Item[]>(() => {
    if (!data) return [];
    const a = periodStart(ym, s);
    const b = periodEnd(ym, s);
    const out: Item[] = [];

    for (const r of data.recs) {
      if (!r.active) continue;
      const due = dueInPeriod(ym, s, r.day_of_month);
      if (!due || new Date(`${r.start_month}T00:00:00`) > due) continue;
      const paid = isPaid(txs, r.name, r.type);
      out.push({
        key: `r-${r.id}`,
        date: due,
        name: r.name,
        amount: r.amount,
        type: r.type,
        tag: "반복",
        status: paid ? "paid" : daysUntil(due) >= 0 ? "pending" : "late",
      });
    }

    for (const i of data.insts) {
      const tag = i.kind === "loan" ? "대출" : "할부";
      const last = instLastDue(i);
      if (last && last >= a && last < b) {
        out.push({ key: `i-${i.id}-p`, date: last, name: i.name, amount: i.monthly_amount, type: "expense", tag, status: "paid" });
      }
      const next = instNextDue(i);
      if (next && next < b && (next >= a || stats.isCurrent)) {
        out.push({
          key: `i-${i.id}-n`,
          date: next,
          name: i.name,
          amount: i.monthly_amount,
          type: "expense",
          tag,
          status: daysUntil(next) >= 0 ? "pending" : "late",
        });
      }
    }
    return out.sort((x, y) => x.date.getTime() - y.date.getTime());
  }, [data, ym, s, txs, stats.isCurrent]);

  const pendingOut = items.filter((i) => i.type === "expense" && i.status !== "paid").reduce((sum, i) => sum + i.amount, 0);
  const pendingIn = items.filter((i) => i.type === "income" && i.status !== "paid").reduce((sum, i) => sum + i.amount, 0);
  const free = totalBudget > 0 && stats.isCurrent ? totalBudget - stats.expense - pendingOut : null;

  return (
    <div className="fade-in space-y-4">
      {error && <p className="text-sm text-red-500">{error}</p>}

      <section className="grid grid-cols-2 gap-3">
        <div className={card}>
          <p className="text-xs text-neutral-500">남은 예정 지출</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">{won(pendingOut)}</p>
        </div>
        <div className={card}>
          <p className="text-xs text-neutral-500">남은 예정 수입</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
            {won(pendingIn)}
          </p>
        </div>
      </section>

      {free !== null && (
        <section className={card}>
          <p className="text-sm text-neutral-500">예산에서 예정 지출을 뺀 금액</p>
          <p className={`mt-1 text-3xl font-extrabold tabular-nums ${free < 0 ? "text-red-500" : ""}`}>
            {free >= 0 ? won(free) : `${won(-free)} 부족`}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            월 예산 {won(totalBudget)} − 지금까지 지출 {won(stats.expense)} − 예정 지출 {won(pendingOut)}
          </p>
        </section>
      )}

      <section className={card}>
        <h2 className="font-bold">이번 기간 예정표</h2>
        {data === null ? (
          <p className="py-10 text-center text-sm text-neutral-500">불러오는 중...</p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            이 기간에 예정된 반복 지출·할부·대출이 없어요
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {items.map((i) => {
              const d = daysUntil(i.date);
              return (
                <li key={i.key} className="flex items-center gap-3 py-3">
                  <div className="w-16 shrink-0 text-xs text-neutral-500">
                    <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                      {i.date.getMonth() + 1}/{i.date.getDate()}
                    </p>
                    <p>{i.date.toLocaleDateString("ko-KR", { weekday: "short" })}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.name}</p>
                    <p className="text-xs text-neutral-500">{i.tag}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-semibold tabular-nums ${
                        i.type === "income" ? "text-blue-600 dark:text-blue-400" : ""
                      }`}
                    >
                      {i.type === "income" ? "+" : "-"}
                      {won(i.amount)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        i.status === "paid"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : i.status === "late"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-indigo-600 dark:text-indigo-300"
                      }`}
                    >
                      {i.status === "paid"
                        ? "완료"
                        : i.status === "late"
                          ? "확인 필요"
                          : d === 0
                            ? "오늘"
                            : `D-${d}`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}