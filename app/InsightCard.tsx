"use client";
import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { card } from "./ui";
import { Cat, Stats, YM, fetchAll, supabase, won } from "./lib";
import { dayIndex, periodEnd, periodStart, shiftYM, useStartDay } from "./period";

type Row = {
  amount: number;
  type: "expense" | "income";
  occurred_at: string;
  category_id: string | null;
};
type Insight = { emoji: string; text: string; tone: "good" | "warn" | "info" };

function build(
  stats: Stats,
  prevRows: Row[],
  prevYm: YM,
  s: number,
  budgets: Record<string, number>,
  catMap: Map<string, Cat>
): Insight[] {
  const { expense, isCurrent, todayDay, daysInMonth, byCategory, spentByKey, uncatCount } = stats;
  if (expense === 0) return [];

  const nameOf = (key: string) => (key === "none" ? "미분류" : (catMap.get(key)?.name ?? "기타"));
  // 이번 기간이 진행 중이면 지난 기간의 같은 시점까지만 비교
  const cutoff = isCurrent ? todayDay : Infinity;
  const label = isCurrent ? "지난달 같은 시점" : "지난달";

  let prevTotal = 0;
  const prevCat = new Map<string, number>();
  for (const r of prevRows) {
    if (r.type !== "expense") continue;
    if (dayIndex(new Date(r.occurred_at), prevYm, s) >= cutoff) continue;
    prevTotal += r.amount;
    const k = r.category_id ?? "none";
    prevCat.set(k, (prevCat.get(k) ?? 0) + r.amount);
  }

  const out: Insight[] = [];
  const total = budgets["total"] ?? 0;

  // 1) 월 예산 상태
  if (total > 0) {
    const ratio = expense / total;
    if (ratio >= 1) {
      out.push({ emoji: "🚨", tone: "warn", text: `월 예산을 ${won(expense - total)} 넘겼어요.` });
    } else if (ratio >= 0.8) {
      out.push({
        emoji: "⚠️",
        tone: "warn",
        text: `월 예산의 ${Math.round(ratio * 100)}%를 썼어요. ${won(total - expense)} 남았어요.`,
      });
    }
  }

  // 2) 기간 말 예상 (이번 기간, 7일 이후부터)
  if (isCurrent && todayDay >= 7) {
    const projected = Math.round((expense / todayDay) * daysInMonth);
    if (total > 0 && projected > total && expense < total) {
      out.push({
        emoji: "📈",
        tone: "warn",
        text: `지금 속도라면 월말에 약 ${won(projected)}으로, 예산보다 ${won(projected - total)} 많아질 수 있어요.`,
      });
    } else if (total > 0 && projected <= total) {
      out.push({
        emoji: "👍",
        tone: "good",
        text: `지금 속도라면 월말 지출은 약 ${won(projected)}으로, 예산 안에서 마무리할 수 있어요.`,
      });
    } else if (total === 0) {
      out.push({ emoji: "📈", tone: "info", text: `지금 속도라면 이번 달 지출은 약 ${won(projected)}이에요.` });
    }
  }

  // 3) 전체 지출 비교
  if (prevTotal > 0) {
    const diff = expense - prevTotal;
    const pct = Math.round((Math.abs(diff) / prevTotal) * 100);
    if (pct < 10) {
      out.push({ emoji: "⚖️", tone: "info", text: `${label}과 비슷한 수준으로 쓰고 있어요.` });
    } else if (diff > 0) {
      out.push({ emoji: "💸", tone: "warn", text: `${label}보다 ${won(diff)} 더 썼어요 (+${pct}%).` });
    } else {
      out.push({ emoji: "🌱", tone: "good", text: `${label}보다 ${won(-diff)} 덜 썼어요 (-${pct}%).` });
    }
  }

  // 4) 가장 많이 늘어난 카테고리
  let up: { name: string; sum: number; prev: number; diff: number } | null = null;
  for (const c of byCategory) {
    if (c.key === "none") continue;
    const p = prevCat.get(c.key) ?? 0;
    const d = c.sum - p;
    const big = p === 0 ? c.sum >= 50000 : d >= 30000 && d / p >= 0.3;
    if (big && (!up || d > up.diff)) up = { name: c.name, sum: c.sum, prev: p, diff: d };
  }
  if (up) {
    out.push({
      emoji: "🔺",
      tone: "warn",
      text:
        up.prev === 0
          ? `${up.name} 지출이 ${won(up.sum)} 새로 생겼어요.`
          : `${up.name} 지출이 ${label}보다 ${Math.round((up.diff / up.prev) * 100)}% 늘었어요 (+${won(up.diff)}).`,
    });
  }

  // 5) 가장 많이 줄어든 카테고리
  let down: { name: string; diff: number } | null = null;
  for (const [key, p] of prevCat) {
    const cur = spentByKey[key] ?? 0;
    const d = p - cur;
    if (d >= 30000 && d / p >= 0.3 && (!down || d > down.diff)) down = { name: nameOf(key), diff: d };
  }
  if (down) {
    out.push({ emoji: "🎉", tone: "good", text: `${down.name} 지출을 ${label}보다 ${won(down.diff)} 줄였어요.` });
  }

  // 6) 카테고리 예산 초과
  let over: { name: string; diff: number } | null = null;
  for (const [key, limit] of Object.entries(budgets)) {
    if (key === "total" || limit <= 0) continue;
    const d = (spentByKey[key] ?? 0) - limit;
    if (d > 0 && (!over || d > over.diff)) over = { name: nameOf(key), diff: d };
  }
  if (over) {
    out.push({ emoji: "🚧", tone: "warn", text: `${over.name} 예산을 ${won(over.diff)} 넘겼어요.` });
  }

  // 7) 미분류
  if (uncatCount > 0) {
    out.push({
      emoji: "🏷️",
      tone: "info",
      text: `분류하지 않은 지출이 ${uncatCount}건 있어요. 분류하면 통계가 더 정확해져요.`,
    });
  }

  return out.slice(0, 4);
}

const DOT = { good: "bg-emerald-500", warn: "bg-amber-500", info: "bg-indigo-400" } as const;

export function InsightCard({
  ym,
  stats,
  budgets,
  catMap,
}: {
  ym: YM;
  stats: Stats;
  budgets: Record<string, number>;
  catMap: Map<string, Cat>;
}) {
  const s = useStartDay();
  const key = `${s}-${ym.y}-${ym.m}`;
  const [loaded, setLoaded] = useState<{ key: string; rows: Row[] } | null>(null);

  // 지난 기간 데이터
  useEffect(() => {
    let alive = true;
    (async () => {
      const prev = shiftYM(ym, -1);
      const start = periodStart(prev, s);
      const end = periodEnd(prev, s);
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
      setLoaded({ key, rows: res.error ? [] : res.data });
    })();
    return () => {
      alive = false;
    };
  }, [ym, s, key]);

  const ready = loaded?.key === key;
  const items = useMemo(
    () => (ready && loaded ? build(stats, loaded.rows, shiftYM(ym, -1), s, budgets, catMap) : []),
    [ready, loaded, stats, ym, s, budgets, catMap]
  );

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-bold">
        <Sparkles size={18} className="text-indigo-500" /> 이번 달 한눈에
      </h2>
      {!ready ? (
        <p className="py-4 text-sm text-neutral-500">분석 중...</p>
      ) : items.length === 0 ? (
        <p className="py-4 text-sm text-neutral-500">지출이 쌓이면 분석 문구가 나타나요.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 text-sm leading-relaxed">
              <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${DOT[it.tone]}`} />
              <span>
                {it.emoji} {it.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}