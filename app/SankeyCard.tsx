"use client";
import { useMemo } from "react";
import { card } from "./ui";
import { Cat, Tx, short, won } from "./lib";

type Node = { key: string; name: string; value: number; color: string };

const W = 900;
const NODE_W = 12;
const X_L = 190;
const X_C = W / 2 - NODE_W / 2;
const X_R = W - 190 - NODE_W;
const GAP = 8;
const MIN_H = 6;

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const link = (x1: number, y1: number, x2: number, y2: number) => {
  const xm = (x1 + x2) / 2;
  return `M${x1},${y1} C${xm},${y1} ${xm},${y2} ${x2},${y2}`;
};

export function SankeyCard({ txs, catMap }: { txs: Tx[]; catMap: Map<string, Cat> }) {
  const data = useMemo(() => {
    const inc = new Map<string, number>();
    const exp = new Map<string, number>();
    let incTotal = 0;
    let expTotal = 0;
    for (const t of txs) {
      if (t.type === "transfer") continue;
      const k = t.category_id ?? "none";
      if (t.type === "income") {
        inc.set(k, (inc.get(k) ?? 0) + t.amount);
        incTotal += t.amount;
      } else {
        exp.set(k, (exp.get(k) ?? 0) + t.amount);
        expTotal += t.amount;
      }
    }
    const toNodes = (m: Map<string, number>, limit: number, fbName: string, fbColor: string): Node[] => {
      const list = [...m.entries()]
        .map(([k, v]) => {
          const c = k === "none" ? null : catMap.get(k);
          return { key: k, name: c?.name ?? fbName, value: v, color: c?.color ?? fbColor };
        })
        .sort((a, b) => b.value - a.value);
      const top = list.slice(0, limit);
      const rest = list.slice(limit).reduce((s, x) => s + x.value, 0);
      if (rest > 0) top.push({ key: "rest", name: "기타", value: rest, color: "#9ca3af" });
      return top;
    };
    const left = toNodes(inc, 5, "기타 수입", "#38bdf8");
    const right = toNodes(exp, 8, "미분류", "#9ca3af");
    const surplus = Math.max(0, incTotal - expTotal);
    const deficit = Math.max(0, expTotal - incTotal);
    if (deficit > 0) left.push({ key: "deficit", name: "부족분(기존 자산)", value: deficit, color: "#f59e0b" });
    if (surplus > 0) right.push({ key: "surplus", name: "남은 돈", value: surplus, color: "#22c55e" });
    return { left, right, total: Math.max(incTotal, expTotal), incTotal, expTotal, surplus, deficit };
  }, [txs, catMap]);

  const layout = useMemo(() => {
    const { left, right, total } = data;
    if (total <= 0) return null;
    const SC = 320 / total;
    const colH = (nodes: Node[]) =>
      nodes.reduce((s, n) => s + Math.max(MIN_H, n.value * SC), 0) + GAP * Math.max(0, nodes.length - 1);
    const H = Math.max(colH(left), colH(right), 320) + 20;
    const place = (nodes: Node[]) => {
      let y = (H - colH(nodes)) / 2;
      return nodes.map((n) => {
        const bh = Math.max(MIN_H, n.value * SC);
        const r = { n, y, bh, th: n.value * SC };
        y += bh + GAP;
        return r;
      });
    };
    const cH = total * SC;
    return { H, L: place(left), R: place(right), cy: (H - cH) / 2, cH };
  }, [data]);

  return (
    <section className={card}>
      <h2 className="font-bold">돈의 흐름</h2>
      <p className="mt-1 text-sm text-neutral-500">이번 기간 수입이 어떤 지출로 흘러갔는지 보여줘요.</p>

      {!layout ? (
        <p className="py-10 text-center text-sm text-neutral-500">이 기간에 수입과 지출 기록이 없어요</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-500">수입</p>
              <p className="mt-1 font-bold tabular-nums text-blue-600 dark:text-blue-400">{won(data.incTotal)}</p>
            </div>
            <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-500">지출</p>
              <p className="mt-1 font-bold tabular-nums">{won(data.expTotal)}</p>
            </div>
            <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-500">{data.deficit > 0 ? "부족분" : "남은 돈"}</p>
              <p
                className={`mt-1 font-bold tabular-nums ${
                  data.deficit > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {won(data.deficit > 0 ? data.deficit : data.surplus)}
              </p>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${W} ${layout.H}`}
              className="min-w-[700px] w-full text-neutral-700 dark:text-neutral-300"
              role="img"
              aria-label="수입에서 지출로 흐르는 돈의 흐름"
            >
              {(() => {
                let acc = layout.cy;
                return layout.L.map((r) => {
                  const y2 = acc + r.th / 2;
                  acc += r.th;
                  return (
                    <path
                      key={`l-${r.n.key}`}
                      d={link(X_L + NODE_W, r.y + r.bh / 2, X_C, y2)}
                      fill="none"
                      stroke={r.n.color}
                      strokeOpacity={0.35}
                      strokeWidth={Math.max(1, r.th)}
                      className="transition hover:[stroke-opacity:0.65]"
                    >
                      <title>
                        {r.n.name} {won(r.n.value)}
                      </title>
                    </path>
                  );
                });
              })()}
              {(() => {
                let acc = layout.cy;
                return layout.R.map((r) => {
                  const y1 = acc + r.th / 2;
                  acc += r.th;
                  return (
                    <path
                      key={`r-${r.n.key}`}
                      d={link(X_C + NODE_W, y1, X_R, r.y + r.bh / 2)}
                      fill="none"
                      stroke={r.n.color}
                      strokeOpacity={0.35}
                      strokeWidth={Math.max(1, r.th)}
                      className="transition hover:[stroke-opacity:0.65]"
                    >
                      <title>
                        {r.n.name} {won(r.n.value)}
                      </title>
                    </path>
                  );
                });
              })()}

              <rect x={X_C} y={layout.cy} width={NODE_W} height={layout.cH} rx={3} fill="var(--ac1)" />

              {layout.L.map((r) => (
                <g key={`ln-${r.n.key}`}>
                  <rect x={X_L} y={r.y} width={NODE_W} height={r.bh} rx={3} fill={r.n.color} />
                  <text
                    x={X_L - 8}
                    y={r.y + r.bh / 2}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize={12}
                    fill="currentColor"
                  >
                    {cut(r.n.name, 9)} {short(r.n.value)}
                  </text>
                </g>
              ))}
              {layout.R.map((r) => (
                <g key={`rn-${r.n.key}`}>
                  <rect x={X_R} y={r.y} width={NODE_W} height={r.bh} rx={3} fill={r.n.color} />
                  <text
                    x={X_R + NODE_W + 8}
                    y={r.y + r.bh / 2}
                    dominantBaseline="central"
                    fontSize={12}
                    fill="currentColor"
                  >
                    {cut(r.n.name, 9)} {short(r.n.value)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </>
      )}
    </section>
  );
}