"use client";
import { Check } from "lucide-react";
import { Badge } from "./ui";
import { Cat, Tx, applyAlias, catsFor, emojiOf, won } from "./lib";
import { useAliases } from "./alias";
import { useMeta } from "./meta";
export function TxRow({
  tx,
  cat,
  cats,
  onOpen,
  onCat,
  selectMode = false,
  selected = false,
  onToggle,
}: {
  tx: Tx;
  cat?: Cat;
  cats: Cat[];
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void;
  selectMode?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const aliases = useAliases();
  const { members } = useMeta();
  const mem = tx.member_id ? members.find((m) => m.id === tx.member_id) : undefined;
  const income = tx.type === "income";
  const transfer = tx.type === "transfer";
  const tags = tx.tags ?? [];
  const name = applyAlias(tx.merchant, aliases);
  const options = catsFor(cats, tx.type);
  const emoji = transfer ? "🔁" : income ? (cat ? emojiOf(cat.name) : "💰") : emojiOf(cat?.name);

  return (
    <li
      onClick={() => (selectMode ? onToggle?.(tx.id) : onOpen(tx))}
      className={`-mx-2 flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-3 transition active:bg-neutral-100 lg:hover:bg-neutral-50 dark:active:bg-neutral-800 lg:dark:hover:bg-neutral-800/60 ${selected ? "bg-indigo-50 dark:bg-indigo-500/10" : ""
        }`}
    >
      {selectMode && (
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${selected
              ? "border-indigo-600 bg-indigo-600 text-white"
              : "border-neutral-300 dark:border-neutral-600"
            }`}
        >
          {selected && <Check size={14} strokeWidth={3} />}
        </span>
      )}
      <Badge emoji={emoji} color={transfer ? "#9ca3af" : (cat?.color ?? "#9ca3af")} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium" title={tx.merchant}>
          {name}
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs text-neutral-500">
          <span className="tabular-nums">
            {new Date(tx.occurred_at).toLocaleTimeString("ko-KR", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </span>
          {mem && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">
              {mem.emoji} {mem.name}
            </span>
          )}
          {transfer && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">이체</span>
          )}
          {tx.source === "manual" && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">직접</span>
          )}
          {!transfer && !selectMode && (
            <select
              onClick={(e) => e.stopPropagation()}
              className={`h-8 max-w-32 rounded-full border-0 px-2.5 text-base sm:h-7 sm:text-xs ${tx.category_id || income
                  ? "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                }`}
              value={tx.category_id ?? ""}
              onChange={(e) => onCat(tx, e.target.value)}
            >
              <option value="">미분류</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {!transfer && selectMode && (
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 dark:bg-neutral-800">
              {cat?.name ?? "미분류"}
            </span>
          )}
        </div>
        {tags.length > 0 && (
          <p className="mt-1 truncate text-xs text-indigo-600 dark:text-indigo-300">
            {tags.map((t) => `#${t}`).join(" ")}
          </p>
        )}
      </div>
      <p
        className={`shrink-0 font-semibold tabular-nums ${income ? "text-blue-600 dark:text-blue-400" : transfer ? "text-neutral-500" : ""
          }`}
      >
        {income ? "+" : transfer ? "" : "-"}
        {won(tx.amount)}
      </p>
    </li>
  );
}