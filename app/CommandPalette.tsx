"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { TX_COLUMNS, Tx, supabase, won } from "./lib";

export type Command = {
  id: string;
  label: string;
  hint?: string;
  keywords?: string;
  run: () => void;
};

type Item = { key: string; label: string; sub?: string; run: () => void };

export function CommandPalette({
  commands,
  onClose,
  onOpenTx,
}: {
  commands: Command[];
  onClose: () => void;
  onOpenTx: (t: Tx) => void;
}) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const [found, setFound] = useState<Tx[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const kw = q.trim().toLowerCase();
  const cmds = useMemo(
    () => commands.filter((c) => !kw || `${c.label} ${c.keywords ?? ""}`.toLowerCase().includes(kw)),
    [commands, kw]
  );

  // 두 글자 이상이면 모든 기간의 내역도 찾음
  useEffect(() => {
    const term = q.trim().replace(/[,()%*\\"'{}]/g, " ").trim();
    if (term.length < 2) {
      setFound([]);
      return;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select(TX_COLUMNS)
        .is("deleted_at", null)
        .or(`merchant.ilike.%${term}%,memo.ilike.%${term}%`)
        .order("occurred_at", { ascending: false })
        .limit(8);
      if (alive && !error) setFound((data ?? []) as unknown as Tx[]);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q]);

  const items: Item[] = [
    ...cmds.map((c) => ({ key: c.id, label: c.label, sub: c.hint, run: c.run })),
    ...found.map((t) => ({
      key: `tx-${t.id}`,
      label: t.merchant,
      sub: `${new Date(t.occurred_at).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })} · ${
        t.type === "income" ? "+" : ""
      }${won(t.amount)}`,
      run: () => onOpenTx(t),
    })),
  ];

  const cur = Math.min(idx, Math.max(0, items.length - 1));
  const go = (it: Item) => {
    onClose();
    it.run();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fade-in relative w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
        <div className="flex items-center gap-3 border-b border-neutral-100 px-4 dark:border-neutral-800">
          <Search size={18} className="shrink-0 text-neutral-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx(Math.min(items.length - 1, cur + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx(Math.max(0, cur - 1));
              } else if (e.key === "Enter" && items[cur]) {
                e.preventDefault();
                go(items[cur]);
              }
            }}
            placeholder="명령이나 가맹점을 검색하세요"
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
          />
          <kbd className="hidden rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 sm:block dark:bg-neutral-800">
            ESC
          </kbd>
        </div>

        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <li className="py-10 text-center text-sm text-neutral-500">일치하는 항목이 없어요</li>
          ) : (
            items.map((it, i) => (
              <li
                key={it.key}
                ref={(el) => {
                  if (el && i === cur) el.scrollIntoView({ block: "nearest" });
                }}
              >
                <button
                  onClick={() => go(it)}
                  onMouseMove={() => setIdx(i)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left ${
                    i === cur ? "bg-indigo-50 dark:bg-indigo-500/15" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                  {it.sub && <span className="shrink-0 text-xs text-neutral-500 tabular-nums">{it.sub}</span>}
                  {i === cur && <CornerDownLeft size={14} className="shrink-0 text-neutral-400" />}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}