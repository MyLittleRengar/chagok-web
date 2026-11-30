"use client";
import { useEffect, useMemo, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Badge, Chip, card } from "./ui";
import { Cat, applyAlias, emojiOf, fetchAll, supabase, won } from "./lib";
import { useAliases } from "./alias";
import { TxLite, detectSubs } from "./subs";
import { clampedDate } from "./schedule";

type Rec = {
  id: string;
  name: string;
  amount: number;
  type: "expense" | "income";
  category_id: string | null;
  day_of_month: number;
  active: boolean;
  start_month: string;
};
type Item = {
  key: string;
  name: string;
  amount: number;
  emoji: string;
  registered: boolean;
  active: boolean;
  since: Date;
  months: number;
  last: Date | null;
  delta: number;
  next: Date | null;
  flag: "stale" | "hike" | null;
};
type Sort = "amount" | "old" | "name";

const DAY = 86_400_000;
const norm = (s: string) => s.trim().toLowerCase();
const monthsBetween = (a: Date, b: Date) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
const dText = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일`;

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 truncate text-lg font-extrabold tabular-nums">{value}</p>
      {sub && <p className="truncate text-xs text-neutral-500">{sub}</p>}
    </div>
  );
}

export function SubscriptionsView({ catMap }: { catMap: Map<string, Cat> }) {
  const aliases = useAliases();
  const [data, setData] = useState<{ recs: Rec[]; rows: TxLite[]; error: boolean } | null>(null);
  const [sort, setSort] = useState<Sort>("amount");
  const [showEnded, setShowEnded] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const start = new Date();
      start.setMonth(start.getMonth() - 24);
      const [a, b] = await Promise.all([
        supabase
          .from("recurring")
          .select("id, name, amount, type, category_id, day_of_month, active, start_month"),
        fetchAll<TxLite>((f, t) =>
          supabase
            .from("transactions")
            .select("merchant, amount, occurred_at")
            .eq("type", "expense")
            .is("deleted_at", null)
            .gte("occurred_at", start.toISOString())
            .order("occurred_at", { ascending: false })
            .order("id")
            .range(f, t)
        ),
      ]);
      if (!alive) return;
      setData({
        recs: a.error ? [] : (a.data ?? []).map((r) => ({ ...(r as Rec), amount: Number(r.amount) })),
        rows: b.error ? [] : b.data,
        error: !!(a.error || b.error),
      });
    })();
    return () => {
      alive = false;
    };
  }, []);

  const items = useMemo<Item[]>(() => {
    if (!data) return [];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const det = detectSubs(data.rows, aliases);
    const used = new Set<string>();
    const out: Item[] = [];

    for (const r of data.recs) {
      if (r.type !== "expense") continue;
      const rn = norm(applyAlias(r.name, aliases));
      const d = det.find((x) => {
        const xn = norm(x.name);
        return xn === rn || xn.includes(rn) || rn.includes(xn);
      });
      if (d) used.add(d.name);
      const since = d?.first ?? new Date(`${r.start_month}T00:00:00`);
      const daysSince = d ? Math.floor((now.getTime() - d.last.getTime()) / DAY) : null;
      const delta = d ? d.amount - d.firstAmount : 0;
      let next: Date | null = null;
      if (r.active) {
        next = clampedDate(today.getFullYear(), today.getMonth(), r.day_of_month);
        if (next < today) next = clampedDate(today.getFullYear(), today.getMonth() + 1, r.day_of_month);
      }
      const cname = r.category_id ? catMap.get(r.category_id)?.name : undefined;
      out.push({
        key: `r-${r.id}`,
        name: r.name,
        amount: r.amount,
        emoji: cname ? emojiOf(cname) : "🔁",
        registered: true,
        active: r.active,
        since,
        months: Math.max(1, monthsBetween(since, now) + 1),
        last: d?.last ?? null,
        delta,
        next,
        flag: !r.active ? null : daysSince !== null && daysSince > 60 ? "stale" : delta > 0 ? "hike" : null,
      });
    }

    for (const d of det) {
      if (used.has(d.name)) continue;
      const delta = d.amount - d.firstAmount;
      out.push({
        key: `d-${d.name}`,
        name: d.name,
        amount: d.amount,
        emoji: "📺",
        registered: false,
        active: d.active,
        since: d.first,
        months: Math.max(1, monthsBetween(d.first, now) + 1),
        last: d.last,
        delta,
        next: d.active ? clampedDate(d.last.getFullYear(), d.last.getMonth() + 1, d.last.getDate()) : null,
        flag: d.active && delta > 0 ? "hike" : null,
      });
    }
    return out;
  }, [data, aliases, catMap]);

  const live = useMemo(() => {
    const a = items.filter((i) => i.active);
    a.sort((x, y) =>
      sort === "amount"
        ? y.amount - x.amount
        : sort === "old"
          ? x.since.getTime() - y.since.getTime()
          : x.name.localeCompare(y.name, "ko")
    );
    return a;
  }, [items, sort]);
  const ended = items.filter((i) => !i.active);
  const flagged = live.filter((i) => i.flag);
  const monthly = live.reduce((s, i) => s + i.amount, 0);
  const top = live.reduce<Item | null>((b, i) => (!b || i.amount > b.amount ? i : b), null);

  const row = (i: Item, dim = false) => (
    <li key={i.key} className={`flex items-center gap-3 py-3 ${dim ? "opacity-60" : ""}`}>
      <Badge emoji={i.emoji} color="#a5b4fc" size={42} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {i.name}
          <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800">
            {i.registered ? "등록됨" : "자동 감지"}
          </span>
        </p>
        <p className="text-xs text-neutral-500 tabular-nums">
          {i.months}개월째
          {!dim && ` · 연 ${won(i.amount * 12)}`}
          {i.next && !dim && ` · 다음 ${dText(i.next)}`}
          {dim && i.last && ` · 마지막 결제 ${dText(i.last)}`}
        </p>
        {i.delta > 0 && !dim && (
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">처음보다 {won(i.delta)} 올랐어요</p>
        )}
      </div>
      <p className="shrink-0 font-semibold tabular-nums">{won(i.amount)}</p>
    </li>
  );

  return (
    <div className="fade-in space-y-4">
      {data === null ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : data.error ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile label="매달 나가는 구독" value={won(monthly)} />
            <Tile label="1년으로 환산" value={won(monthly * 12)} />
            <Tile label="구독 개수" value={`${live.length}개`} />
            <Tile label="가장 비싼 구독" value={top ? won(top.amount) : "-"} sub={top?.name} />
          </section>

          {flagged.length > 0 && (
            <section className="rounded-3xl bg-amber-50 p-5 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20">
              <h2 className="flex items-center gap-2 font-bold">
                <TriangleAlert size={18} /> 점검해 볼 구독
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {flagged.map((i) => (
                  <li key={i.key}>
                    <b>{i.name}</b>
                    {i.flag === "stale"
                      ? ` · 등록은 되어 있는데 최근 결제가 없어요${i.last ? ` (마지막 ${dText(i.last)})` : ""}. 해지했다면 반복 설정을 꺼 주세요.`
                      : ` · 처음보다 ${won(i.delta)} 올랐어요. 연 ${won(i.delta * 12)} 더 나가는 셈이에요.`}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={card}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">구독 목록</h2>
              <div className="flex gap-1.5">
                <Chip active={sort === "amount"} onClick={() => setSort("amount")}>금액순</Chip>
                <Chip active={sort === "old"} onClick={() => setSort("old")}>오래된 순</Chip>
                <Chip active={sort === "name"} onClick={() => setSort("name")}>이름순</Chip>
              </div>
            </div>
            {live.length === 0 ? (
              <p className="py-10 text-center text-sm text-neutral-500">
                아직 찾은 구독이 없어요. 반복 지출을 등록하거나 3개월 이상 쌓이면 자동으로 찾아 줘요.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">{live.map((i) => row(i))}</ul>
            )}
          </section>

          {ended.length > 0 && (
            <section className={card}>
              <button
                onClick={() => setShowEnded((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <h2 className="font-bold">끊긴 것 같아요 ({ended.length})</h2>
                <span className="text-sm text-indigo-600 dark:text-indigo-300">{showEnded ? "접기" : "보기"}</span>
              </button>
              {showEnded && (
                <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
                  {ended.map((i) => row(i, true))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}