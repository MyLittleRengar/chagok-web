"use client";
import { useMemo } from "react";
import { ProgressBar, card } from "./ui";
import { Tx, won } from "./lib";
import { useMeta } from "./meta";

export function MemberCard({ txs }: { txs: Tx[] }) {
  const { members } = useMeta();

  const rows = useMemo(() => {
    const m = new Map<string, number>();
    let total = 0;
    for (const t of txs) {
      if (t.type !== "expense") continue;
      const k = t.member_id ?? "none";
      m.set(k, (m.get(k) ?? 0) + t.amount);
      total += t.amount;
    }
    const list = [...members.map((x) => ({ key: x.id, name: x.name, emoji: x.emoji })), { key: "none", name: "미지정", emoji: "❔" }]
      .map((x) => ({ ...x, sum: m.get(x.key) ?? 0 }))
      .filter((x) => x.sum > 0)
      .sort((a, b) => b.sum - a.sum);
    return { list, total };
  }, [txs, members]);

  if (members.length === 0) return null;

  return (
    <section className={card}>
      <h2 className="font-bold">멤버별 지출</h2>
      {rows.list.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">이 기간에 지출이 없어요</p>
      ) : (
        <ul className="mt-3 space-y-3.5">
          {rows.list.map((r) => (
            <li key={r.key}>
              <div className="mb-1.5 flex items-center gap-2 text-sm">
                <span className="text-lg">{r.emoji}</span>
                <span className="flex-1 truncate font-medium">{r.name}</span>
                <span className="text-xs text-neutral-500">
                  {rows.total > 0 ? Math.round((r.sum / rows.total) * 100) : 0}%
                </span>
                <span className="w-24 text-right font-semibold tabular-nums">{won(r.sum)}</span>
              </div>
              <ProgressBar value={r.sum} max={rows.list[0].sum} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}