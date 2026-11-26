"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Chip, card } from "./ui";
import { TxRow } from "./TxRow";
import { Cat, Tx, TxFilter, groupTxs, won } from "./lib";

type Props = {
  txs: Tx[];
  cats: Cat[];
  catMap: Map<string, Cat>;
  filter: TxFilter;
  setFilter: (f: TxFilter) => void;
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void;
};

export function TxView({ txs, cats, catMap, filter, setFilter, onOpen, onCat }: Props) {
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return txs.filter((t) => {
      if (filter === "expense" && t.type !== "expense") return false;
      if (filter === "income" && t.type !== "income") return false;
      if (filter === "uncat" && (t.type !== "expense" || t.category_id)) return false;
      if (catFilter && t.category_id !== catFilter) return false;
      if (
        kw &&
        !t.merchant.toLowerCase().includes(kw) &&
        !(t.memo ?? "").toLowerCase().includes(kw)
      )
        return false;
      return true;
    });
  }, [txs, filter, catFilter, q]);

  const groups = useMemo(() => groupTxs(list), [list]);
  const sumExp = list.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const sumInc = list.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const uncat = txs.filter((t) => t.type === "expense" && !t.category_id).length;

  return (
    <div className="fade-in space-y-4">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-base outline-none ring-1 ring-black/5 focus:ring-indigo-500 dark:bg-neutral-900 dark:ring-white/10"
          placeholder="가맹점이나 메모 검색"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>전체</Chip>
        <Chip active={filter === "expense"} onClick={() => setFilter("expense")}>지출</Chip>
        <Chip active={filter === "income"} onClick={() => setFilter("income")}>수입</Chip>
        <Chip active={filter === "uncat"} onClick={() => setFilter("uncat")}>
          미분류{uncat > 0 ? ` ${uncat}` : ""}
        </Chip>
        <select
          className="h-9 shrink-0 rounded-full bg-white px-3 text-base ring-1 ring-black/5 sm:text-sm dark:bg-neutral-900 dark:ring-white/10 [&>option]:text-black"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="">모든 카테고리</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <section className={card}>
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold">{list.length}건</span>
          <span className="text-neutral-500 tabular-nums">
            지출 {won(sumExp)}
            {sumInc > 0 && ` · 수입 ${won(sumInc)}`}
          </span>
        </div>

        {list.length === 0 && (
          <div className="py-14 text-center text-neutral-500">
            <p className="text-3xl">🔍</p>
            <p className="mt-2 text-sm">조건에 맞는 내역이 없어요</p>
          </div>
        )}

        {groups.map((g) => (
          <div key={g.key} className="mt-4">
            <div className="flex items-center justify-between py-1 text-xs font-semibold text-neutral-500">
              <span>{g.label}</span>
              {g.spend > 0 && <span className="tabular-nums">-{won(g.spend)}</span>}
            </div>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {g.items.map((t) => (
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
          </div>
        ))}
      </section>
    </div>
  );
}