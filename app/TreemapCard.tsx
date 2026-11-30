"use client";
import { useMemo } from "react";
import { card } from "./ui";
import { isLight } from "./colors";
import { Stats, emojiOf, won } from "./lib";
import { useDetail } from "./detail";

type R = { x: number; y: number; w: number; h: number };
const W = 100;
const H = 64;

// 값이 큰 순서로 정렬된 목록을 W×H 안에 정사각형에 가까운 블록으로 배치
function squarify(vals: number[]): R[] {
  const total = vals.reduce((a, b) => a + b, 0);
  const out: R[] = new Array(vals.length);
  if (total <= 0) return [];
  const areas = vals.map((v) => (v / total) * W * H);
  const worst = (row: number[], side: number) => {
    const sum = row.reduce((a, b) => a + b, 0);
    return Math.max(
      (side * side * Math.max(...row)) / (sum * sum),
      (sum * sum) / (side * side * Math.min(...row))
    );
  };
  let x = 0;
  let y = 0;
  let w = W;
  let h = H;
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    const row = [areas[i]];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]], side) <= worst(row, side)) {
      row.push(areas[j]);
      j++;
    }
    const sum = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const colW = sum / h;
      let cy = y;
      row.forEach((a, k) => {
        const hh = a / colW;
        out[i + k] = { x, y: cy, w: colW, h: hh };
        cy += hh;
      });
      x += colW;
      w -= colW;
    } else {
      const rowH = sum / w;
      let cx = x;
      row.forEach((a, k) => {
        const ww = a / rowH;
        out[i + k] = { x: cx, y, w: ww, h: rowH };
        cx += ww;
      });
      y += rowH;
      h -= rowH;
    }
    i = j;
  }
  return out;
}

export function TreemapCard({ stats }: { stats: Stats }) {
  const openDetail = useDetail();

  const items = useMemo(() => {
    const list = stats.byCategory.filter((c) => c.sum > 0);
    const top = list.slice(0, 12).map((c) => ({
      key: c.key,
      name: c.name,
      color: c.color,
      sum: c.sum,
      link: c.key !== "none",
    }));
    const rest = list.slice(12).reduce((a, c) => a + c.sum, 0);
    if (rest > 0) top.push({ key: "rest", name: "나머지", color: "#9ca3af", sum: rest, link: false });
    return top.sort((a, b) => b.sum - a.sum);
  }, [stats.byCategory]);

  const rects = useMemo(() => squarify(items.map((i) => i.sum)), [items]);
  const total = stats.expense;

  return (
    <section className={card}>
      <h2 className="font-bold">카테고리 트리맵</h2>
      <p className="mt-1 text-sm text-neutral-500">블록이 클수록 많이 쓴 카테고리예요. 눌러서 자세히 볼 수 있어요.</p>
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">아직 지출이 없어요</p>
      ) : (
        <div className="relative mt-3 w-full overflow-hidden rounded-2xl" style={{ aspectRatio: `${W} / ${H}` }}>
          {items.map((it, i) => {
            const r = rects[i];
            if (!r) return null;
            const light = isLight(it.color);
            const showName = r.w > 9 && r.h > 10;
            const showAmt = r.w > 16 && r.h > 16;
            const emoji = it.key === "none" ? "🏷️" : it.key === "rest" ? "" : emojiOf(it.name);
            return (
              <button
                key={it.key}
                disabled={!it.link}
                onClick={() => it.link && openDetail({ kind: "category", id: it.key })}
                title={`${it.name} ${won(it.sum)}`}
                className="absolute p-[2px] text-left"
                style={{
                  left: `${(r.x / W) * 100}%`,
                  top: `${(r.y / H) * 100}%`,
                  width: `${(r.w / W) * 100}%`,
                  height: `${(r.h / H) * 100}%`,
                }}
              >
                <span
                  className="flex h-full w-full flex-col justify-between overflow-hidden rounded-xl p-2"
                  style={{ background: it.color, color: light ? "#1f2937" : "#ffffff" }}
                >
                  {showName && (
                    <span className="truncate text-xs font-semibold">
                      {emoji} {it.name}
                    </span>
                  )}
                  {showAmt && (
                    <span className="text-sm font-bold tabular-nums">
                      {won(it.sum)}
                      <span className="ml-1 text-xs font-medium opacity-80">
                        {total > 0 ? Math.round((it.sum / total) * 100) : 0}%
                      </span>
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}