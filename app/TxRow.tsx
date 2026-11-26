"use client";
import { Badge } from "./ui";
import { Cat, Tx, emojiOf, won } from "./lib";

export function TxRow({
  tx,
  cat,
  cats,
  onOpen,
  onCat,
}: {
  tx: Tx;
  cat?: Cat;
  cats: Cat[];
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void;
}) {
  const income = tx.type === "income";
  return (
    <li
      onClick={() => onOpen(tx)}
      className="-mx-2 flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-3 transition active:bg-neutral-100 lg:hover:bg-neutral-50 dark:active:bg-neutral-800 lg:dark:hover:bg-neutral-800/60"
    >
      <Badge emoji={income ? "💰" : emojiOf(cat?.name)} color={cat?.color ?? "#9ca3af"} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{tx.merchant}</p>
        <div className="mt-1 flex items-center gap-2 text-xs text-neutral-500">
          <span className="tabular-nums">
            {new Date(tx.occurred_at).toLocaleTimeString("ko-KR", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </span>
          {tx.source === "manual" && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">직접</span>
          )}
          {!income && (
            <select
              onClick={(e) => e.stopPropagation()}
              className={`h-8 max-w-32 rounded-full border-0 px-2.5 text-base sm:h-7 sm:text-xs [&>option]:text-black ${
                tx.category_id
                  ? "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
              }`}
              value={tx.category_id ?? ""}
              onChange={(e) => onCat(tx, e.target.value)}
            >
              <option value="">미분류</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <p
        className={`shrink-0 font-semibold tabular-nums ${
          income ? "text-blue-600 dark:text-blue-400" : ""
        }`}
      >
        {income ? "+" : "-"}
        {won(tx.amount)}
      </p>
    </li>
  );
}