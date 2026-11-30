"use client";
import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { card } from "./ui";
import { Cat, YM, emojiOf, fetchAll, pad, short, supabase } from "./lib";
import { periodEnd, periodOf, periodStart, shiftYM, useStartDay } from "./period";
import { useDetail } from "./detail";

type Row = { amount: number; category_id: string | null; occurred_at: string };

export function PivotTable({ ym, catMap }: { ym: YM; catMap: Map<string, Cat> }) {
  const s = useStartDay();
  const openDetail = useDetail();
  const key = `${s}-${ym.y}-${ym.m}`;
  const [loaded, setLoaded] = useState<{ key: string; rows: Row[]; error: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const start = periodStart(shiftYM(ym, -11), s);
      const end = periodEnd(ym, s);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, category_id, occurred_at")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setLoaded({ key, rows: res.error ? [] : res.data, error: !!res.error });
    })();
    return () => {
      alive = false;
    };
  }, [ym, s, key]);

  const ready = loaded?.key === key;
  const cols = useMemo(() => Array.from({ length: 12 }, (_, i) => shiftYM(ym, i - 11)), [ym]);

  const table = useMemo(() => {
    if (!ready || !loaded) return null;
    const map = new Map<string, number[]>();
    for (const r of loaded.rows) {
      const p = periodOf(new Date(r.occurred_at), s);
      const i = cols.findIndex((c) => c.y === p.y && c.m === p.m);
      if (i < 0) continue;
      const k = r.category_id ?? "none";
      const arr = map.get(k) ?? new Array<number>(12).fill(0);
      arr[i] += Number(r.amount);
      map.set(k, arr);
    }
    const rows = [...map.entries()]
      .map(([k, vals]) => {
        const c = k === "none" ? null : catMap.get(k);
        return {
          key: k,
          name: c?.name ?? "미분류",
          vals,
          total: vals.reduce((a, b) => a + b, 0),
        };
      })
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total);
    const colTotals = cols.map((_, i) => rows.reduce((sum, r) => sum + r.vals[i], 0));
    const max = Math.max(1, ...rows.flatMap((r) => r.vals));
    return { rows, colTotals, grand: colTotals.reduce((a, b) => a + b, 0), max };
  }, [ready, loaded, cols, s, catMap]);

  const exportCsv = () => {
    if (!table) return;
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const head = ["카테고리", ...cols.map((c) => `${c.y}.${pad(c.m + 1)}`), "합계"];
    const lines = [
      head.join(","),
      ...table.rows.map((r) => [esc(r.name), ...r.vals, r.total].join(",")),
      ["합계", ...table.colTotals, table.grand].join(","),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "차곡_카테고리별_월표.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold">카테고리 × 월 표</h2>
          <p className="mt-1 text-sm text-neutral-500">최근 12개 기간의 지출이에요.</p>
        </div>
        <button
          onClick={exportCsv}
          disabled={!table || table.rows.length === 0}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-neutral-100 px-4 text-sm font-semibold active:bg-neutral-200 disabled:opacity-40 dark:bg-neutral-800"
        >
          <Download size={16} /> CSV
        </button>
      </div>

      {!ready ? (
        <p className="py-12 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : loaded?.error || !table ? (
        <p className="py-12 text-center text-sm text-neutral-500">
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </p>
      ) : table.rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-neutral-500">이 기간에 지출이 없어요</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
          <table className="w-full min-w-[900px] border-collapse text-sm tabular-nums">
            <thead>
              <tr className="bg-neutral-50 text-xs text-neutral-500 dark:bg-neutral-800/60">
                <th className="sticky left-0 z-10 bg-neutral-50 px-3 py-2 text-left font-medium dark:bg-neutral-800">
                  카테고리
                </th>
                {cols.map((c, i) => (
                  <th key={`${c.y}-${c.m}`} className="px-2 py-2 text-right font-medium">
                    <span className="block text-[10px] opacity-60">{i === 0 || c.m === 0 ? c.y : "\u00A0"}</span>
                    {c.m + 1}월
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-semibold">합계</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r.key} className="border-t border-neutral-100 dark:border-neutral-800">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 dark:bg-neutral-900">
                    <button
                      disabled={r.key === "none"}
                      onClick={() => openDetail({ kind: "category", id: r.key })}
                      className="whitespace-nowrap text-left font-medium disabled:cursor-default"
                    >
                      {r.key === "none" ? "🏷️" : emojiOf(r.name)} {r.name}
                    </button>
                  </td>
                  {r.vals.map((v, i) => (
                    <td
                      key={i}
                      className="px-2 py-2 text-right"
                      style={{
                        background:
                          v > 0
                            ? `color-mix(in srgb, var(--ac1) ${Math.round(6 + 30 * (v / table.max))}%, transparent)`
                            : undefined,
                      }}
                    >
                      {v > 0 ? short(v) : <span className="text-neutral-300 dark:text-neutral-700">·</span>}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right font-semibold">{short(r.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-neutral-200 bg-neutral-50 font-semibold dark:border-neutral-700 dark:bg-neutral-800/60">
                <td className="sticky left-0 z-10 bg-neutral-50 px-3 py-2 dark:bg-neutral-800">합계</td>
                {table.colTotals.map((v, i) => (
                  <td key={i} className="px-2 py-2 text-right">
                    {v > 0 ? short(v) : "·"}
                  </td>
                ))}
                <td className="px-3 py-2 text-right">{short(table.grand)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}