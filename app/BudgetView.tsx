"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Badge, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { BudgetSuggest } from "./BudgetSuggest";
import { BudgetCalc, periodKey } from "./budget";
import { Cat, Stats, YM, emojiOf, supabase, won } from "./lib";

type Editing = { key: string; name: string } | null;
type Scope = "base" | "month";

export function BudgetView({
  cats,
  stats,
  ym,
  budgets,
  calc,
  carryOn,
  onCarry,
  onSaved,
}: {
  cats: Cat[];
  stats: Stats;
  ym: YM;
  budgets: Record<string, number>;
  calc: BudgetCalc;
  carryOn: boolean;
  onCarry: (v: boolean) => Promise<string | null>;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState<Editing>(null);
  const [val, setVal] = useState("");
  const [scope, setScope] = useState<Scope>("base");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [suggest, setSuggest] = useState(false);
  const [carryErr, setCarryErr] = useState("");

  const eff = calc.eff;
  const total = eff["total"] ?? 0;
  const spent = stats.expense;
  const remain = total - spent;
  const leftDays = stats.daysInMonth - stats.todayDay + 1;
  const period = periodKey(ym);

  const valueFor = (key: string, sc: Scope) => {
    const base = budgets[key] ?? 0;
    if (sc === "base") return base > 0 ? String(base) : "";
    const own = (eff[key] ?? 0) - (calc.carry[key] ?? 0);
    const v = calc.overridden.has(key) ? own : base;
    return v > 0 ? String(v) : "";
  };

  const open = (key: string, name: string) => {
    const sc: Scope = calc.overridden.has(key) ? "month" : "base";
    setEditing({ key, name });
    setScope(sc);
    setVal(valueFor(key, sc));
    setError("");
  };

  const pickScope = (sc: Scope) => {
    if (!editing) return;
    setScope(sc);
    setVal(valueFor(editing.key, sc));
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    const amt = Number(val);
    const empty = !val || amt <= 0;
    const res =
      scope === "base"
        ? empty
          ? await supabase.from("budgets").delete().eq("key", editing.key)
          : await supabase.from("budgets").upsert({ key: editing.key, amount: amt }, { onConflict: "user_id,key" })
        : empty
          ? await supabase.from("budget_overrides").delete().eq("period", period).eq("key", editing.key)
          : await supabase
              .from("budget_overrides")
              .upsert({ period, key: editing.key, amount: amt }, { onConflict: "user_id,period,key" });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    setEditing(null);
    onSaved();
  };

  const resetOverride = async () => {
    if (!editing) return;
    setBusy(true);
    const { error: err } = await supabase
      .from("budget_overrides")
      .delete()
      .eq("period", period)
      .eq("key", editing.key);
    setBusy(false);
    if (err) return setError(err.message);
    setEditing(null);
    onSaved();
  };

  const toggleCarry = async () => {
    setCarryErr("");
    const err = await onCarry(!carryOn);
    if (err) setCarryErr(err);
  };

  const Tag = ({ children }: { children: React.ReactNode }) => (
    <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
      {children}
    </span>
  );

  return (
    <div className="fade-in space-y-4">
      <section className={card}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold">
            월 전체 예산
            {calc.overridden.has("total") && <Tag>이번 달 조정</Tag>}
          </h2>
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
                <span className="text-neutral-500">하루 {won(Math.floor(remain / leftDays))} 사용 가능</span>
              )}
            </div>
            {(calc.carry["total"] ?? 0) > 0 && (
              <p className="mt-2 text-xs text-indigo-600 dark:text-indigo-300">
                지난 기간에 남긴 {won(calc.carry["total"])}이 이월돼 있어요
              </p>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">
            한 달에 쓸 금액을 정해 두면 진행률과 남은 금액을 보여드려요.
          </p>
        )}
      </section>

      <section className={card}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-bold">남은 예산 이월</p>
            <p className="mt-0.5 text-sm text-neutral-500">
              지난 기간에 남긴 예산을 이번 기간 예산에 더해요. 초과한 금액은 차감하지 않아요.
            </p>
          </div>
          <button
            onClick={toggleCarry}
            aria-label="남은 예산 이월"
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${
              carryOn ? "bg-indigo-600" : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                carryOn ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>
        {carryErr && <p className="mt-2 text-sm text-red-500">{carryErr}</p>}
        <button
          onClick={() => setSuggest(true)}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-50 font-semibold text-indigo-700 active:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
        >
          <Sparkles size={16} /> 최근 3개월 평균으로 예산 추천받기
        </button>
      </section>

      <section className={card}>
        <h2 className="mb-3 font-bold">카테고리별 예산</h2>
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {cats.map((c) => {
            const limit = eff[c.id] ?? 0;
            const used = stats.spentByKey[c.id] ?? 0;
            const cr = calc.carry[c.id] ?? 0;
            return (
              <li
                key={c.id}
                onClick={() => open(c.id, c.name)}
                className="-mx-2 cursor-pointer rounded-2xl px-2 py-3.5 active:bg-neutral-100 lg:hover:bg-neutral-50 dark:active:bg-neutral-800 lg:dark:hover:bg-neutral-800/60"
              >
                <div className="flex items-center gap-3">
                  <Badge emoji={emojiOf(c.name)} color={c.color ?? "#9ca3af"} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {c.name}
                      {calc.overridden.has(c.id) && <Tag>이번 달 조정</Tag>}
                    </p>
                    <p className="text-xs text-neutral-500 tabular-nums">
                      {limit > 0 ? `${won(used)} / ${won(limit)}` : `${won(used)} 사용 · 예산 없음`}
                      {cr > 0 && ` · 이월 +${won(cr)}`}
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
            <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
              {(
                [
                  { id: "base", label: "매달 기본" },
                  { id: "month", label: `${ym.m + 1}월만` },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  onClick={() => pickScope(o.id)}
                  className={`h-10 rounded-xl text-sm font-semibold transition ${
                    scope === o.id ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="text-sm text-neutral-500">
              {scope === "base"
                ? "매달 적용되는 기본 예산이에요. 비워 두고 저장하면 삭제돼요."
                : "이번 기간에만 적용돼요. 비워 두고 저장하면 조정이 해제돼요."}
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
            {calc.overridden.has(editing.key) && (
              <button
                onClick={resetOverride}
                disabled={busy}
                className="h-11 w-full rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 dark:bg-neutral-800"
              >
                이번 달 조정 해제
              </button>
            )}
          </div>
        </Sheet>
      )}

      {suggest && (
        <BudgetSuggest
          cats={cats}
          budgets={budgets}
          ym={ym}
          onClose={() => setSuggest(false)}
          onApplied={onSaved}
        />
      )}
    </div>
  );
}