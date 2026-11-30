"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { card } from "./ui";
import { fetchAll, pad, supabase, won } from "./lib";

type Row = { amount: number; occurred_at: string };
const CELL = 14;
const GAP = 3;
const STEP = CELL + GAP;
const PCT = [0, 18, 38, 62, 92];
const DOW = ["일", "월", "화", "수", "목", "금", "토"];

const dkey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 truncate font-bold tabular-nums">{value}</p>
      {sub && <p className="truncate text-xs text-neutral-500">{sub}</p>}
    </div>
  );
}

export function YearHeatmap({ initialYear }: { initialYear: number }) {
  const [year, setYear] = useState(initialYear);
  const [loaded, setLoaded] = useState<{ year: number; rows: Row[]; error: boolean } | null>(null);
  const nowYear = useMemo(() => new Date().getFullYear(), []);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, occurred_at")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", new Date(year, 0, 1).toISOString())
          .lt("occurred_at", new Date(year + 1, 0, 1).toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setLoaded({ year, rows: res.error ? [] : res.data, error: !!res.error });
    })();
    return () => {
      alive = false;
    };
  }, [year]);

  const ready = loaded?.year === year;

  const m = useMemo(() => {
    if (!ready || !loaded) return null;
    const byDay = new Map<string, number>();
    for (const r of loaded.rows) {
      const k = dkey(new Date(r.occurred_at));
      byDay.set(k, (byDay.get(k) ?? 0) + Number(r.amount));
    }
    const jan1 = new Date(year, 0, 1);
    const lead = jan1.getDay();
    const days = Math.round((new Date(year + 1, 0, 1).getTime() - jan1.getTime()) / 86_400_000);
    const weeks = Math.ceil((lead + days) / 7);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    type Cell = { date: Date; v: number; future: boolean } | null;
    const cells: Cell[] = [];
    for (let i = 0; i < weeks * 7; i++) {
      const di = i - lead;
      if (di < 0 || di >= days) {
        cells.push(null);
      } else {
        const d = new Date(year, 0, 1 + di);
        cells.push({ date: d, v: byDay.get(dkey(d)) ?? 0, future: d > today });
      }
    }

    const vals = cells
      .filter((c): c is NonNullable<Cell> => !!c && c.v > 0)
      .map((c) => c.v)
      .sort((a, b) => a - b);
    const q = (p: number) => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))] : 0);
    const q1 = q(0.25);
    const q2 = q(0.5);
    const q3 = q(0.75);
    const level = (v: number) => (v <= 0 ? 0 : v <= q1 ? 1 : v <= q2 ? 2 : v <= q3 ? 3 : 4);

    let total = 0;
    let spendDays = 0;
    let elapsed = 0;
    let streak = 0;
    let longest = 0;
    let best: { date: Date; v: number } | null = null;
    for (const c of cells) {
      if (!c || c.future) continue;
      elapsed++;
      total += c.v;
      if (c.v > 0) {
        spendDays++;
        streak = 0;
        if (!best || c.v > best.v) best = { date: c.date, v: c.v };
      } else {
        streak++;
        if (streak > longest) longest = streak;
      }
    }

    const labels = Array.from({ length: 12 }, (_, mo) => {
      const first = new Date(year, mo, 1);
      const off = Math.round((first.getTime() - jan1.getTime()) / 86_400_000) + lead;
      return { mo, wk: Math.floor(off / 7) };
    });

    return { cells, weeks, level, total, spendDays, noSpend: elapsed - spendDays, longest, best, labels };
  }, [ready, loaded, year]);

  useEffect(() => {
    if (m && year === nowYear) scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, [m, year, nowYear]);

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">연간 지출 히트맵</h2>
        <div className="flex items-center">
          <button className={btn} onClick={() => setYear(year - 1)} aria-label="이전 해">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-14 text-center text-sm font-semibold tabular-nums">{year}년</span>
          <button className={btn} disabled={year >= nowYear} onClick={() => setYear(year + 1)} aria-label="다음 해">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {!ready ? (
        <p className="py-12 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : loaded?.error || !m ? (
        <p className="py-12 text-center text-sm text-neutral-500">
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </p>
      ) : (
        <>
          <div ref={scroller} className="mt-4 overflow-x-auto pb-2">
            <div className="relative" style={{ width: m.weeks * STEP, paddingTop: 18 }}>
              {m.labels.map((l) => (
                <span
                  key={l.mo}
                  className="absolute top-0 text-[10px] text-neutral-400"
                  style={{ left: l.wk * STEP }}
                >
                  {l.mo + 1}월
                </span>
              ))}
              <div
                style={{
                  display: "grid",
                  gridAutoFlow: "column",
                  gridTemplateRows: `repeat(7, ${CELL}px)`,
                  gridAutoColumns: `${CELL}px`,
                  gap: GAP,
                }}
              >
                {m.cells.map((c, i) =>
                  c ? (
                    <div
                      key={i}
                      title={`${c.date.getMonth() + 1}월 ${c.date.getDate()}일 (${DOW[c.date.getDay()]}) · ${
                        c.v > 0 ? won(c.v) : "지출 없음"
                      }`}
                      className="rounded-[4px]"
                      style={{
                        background: c.future
                          ? "rgba(128,128,128,0.05)"
                          : c.v <= 0
                            ? "rgba(128,128,128,0.14)"
                            : `color-mix(in srgb, var(--ac1) ${PCT[m.level(c.v)]}%, transparent)`,
                      }}
                    />
                  ) : (
                    <div key={i} />
                  )
                )}
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-neutral-500">
            적게
            {[0, 1, 2, 3, 4].map((l) => (
              <i
                key={l}
                className="inline-block h-3 w-3 rounded-[3px]"
                style={{
                  background:
                    l === 0 ? "rgba(128,128,128,0.14)" : `color-mix(in srgb, var(--ac1) ${PCT[l]}%, transparent)`,
                }}
              />
            ))}
            많이
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Tile label="총 지출" value={won(m.total)} />
            <Tile label="지출한 날" value={`${m.spendDays}일`} />
            <Tile label="무지출 일수" value={`${m.noSpend}일`} />
            <Tile label="최장 무지출 연속" value={`${m.longest}일`} />
            <Tile
              label="최고 지출일"
              value={m.best ? won(m.best.v) : "-"}
              sub={m.best ? `${m.best.date.getMonth() + 1}월 ${m.best.date.getDate()}일` : undefined}
            />
          </div>
        </>
      )}
    </section>
  );
}