"use client";
import { useState } from "react";
import { Badge, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, Stats, emojiOf, supabase, won } from "./lib";

type Editing = { key: string; name: string } | null;

export function BudgetView({
  cats,
  stats,
  budgets,
  onSaved,
}: {
  cats: Cat[];
  stats: Stats;
  budgets: Record<string, number>;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState<Editing>(null);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const total = budgets["total"] ?? 0;
  const spent = stats.expense;
  const remain = total - spent;
  const leftDays = stats.daysInMonth - stats.todayDay + 1;

  const open = (key: string, name: string) => {
    setEditing({ key, name });
    setVal(budgets[key] ? String(budgets[key]) : "");
    setError("");
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    const amt = Number(val);
    const res =
      !val || amt <= 0
        ? await supabase.from("budgets").delete().eq("key", editing.key)
        : await supabase
            .from("budgets")
            .upsert({ key: editing.key, amount: amt }, { onConflict: "user_id,key" });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setEditing(null);
    onSaved();
  };

  return (
    <div className="fade-in space-y-4">
      <section className={card}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold">월 전체 예산</h2>
          <button
            onClick={() => open("total", "월 전체 예산")}
            className="text-sm text-indigo-600 dark:text-indigo-400"
          >
            {total > 0 ? "수정" : "설정하기"}
          </button>
        </div>
        {total > 0 ? (
          <>
            <p className="mt-3 text-3xl font-extrabold tabular-nums">
              {won(spent)}
              <span className="ml-2 text-base font-medium text-neutral-400">/ {won(total)}</span>
            </p>
            <div className="mt-4">
              <ProgressBar value={spent} max={total} />
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
              <span className={remain < 0 ? "font-semibold text-red-500" : "text-neutral-500"}>
                {remain >= 0 ? `${won(remain)} 남았어요` : `${won(-remain)} 초과했어요`}
              </span>
              {stats.isCurrent && remain > 0 && (
                <span className="text-neutral-500">
                  하루 {won(Math.floor(remain / leftDays))} 사용 가능
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">
            한 달에 쓸 금액을 정해 두면 진행률과 남은 금액을 보여드려요.
          </p>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-3 font-bold">카테고리별 예산</h2>
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {cats.map((c) => {
            const limit = budgets[c.id] ?? 0;
            const used = stats.spentByKey[c.id] ?? 0;
            return (
              <li
                key={c.id}
                onClick={() => open(c.id, c.name)}
                className="-mx-2 cursor-pointer rounded-2xl px-2 py-3.5 active:bg-neutral-100 lg:hover:bg-neutral-50 dark:active:bg-neutral-800 lg:dark:hover:bg-neutral-800/60"
              >
                <div className="flex items-center gap-3">
                  <Badge emoji={emojiOf(c.name)} color={c.color ?? "#9ca3af"} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-neutral-500 tabular-nums">
                      {limit > 0 ? `${won(used)} / ${won(limit)}` : `${won(used)} 사용 · 예산 없음`}
                    </p>
                  </div>
                  {limit > 0 && (
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        used > limit ? "text-red-500" : "text-neutral-500"
                      }`}
                    >
                      {Math.round((used / limit) * 100)}%
                    </span>
                  )}
                </div>
                {limit > 0 && (
                  <div className="mt-2.5">
                    <ProgressBar value={used} max={limit} color={c.color ?? "#6366f1"} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {editing && (
        <Sheet title={editing.name} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <p className="text-sm text-neutral-500">
              월 예산 금액을 입력하세요. 비워 두고 저장하면 예산이 삭제돼요.
            </p>
            <input
              className={`${inputCls} text-2xl font-bold tabular-nums`}
              inputMode="numeric"
              placeholder="예: 500,000"
              value={val ? Number(val).toLocaleString("ko-KR") : ""}
              onChange={(e) => setVal(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              onClick={save}
              disabled={busy}
              className={`${primaryBtn} w-full`}
              style={{ backgroundImage: gradient }}
            >
              {busy ? "저장 중..." : "저장"}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}