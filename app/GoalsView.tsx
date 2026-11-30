"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase, won } from "./lib";
import { GoalSimulator } from "./GoalSimulator";

type Goal = {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  deadline: string | null;
  emoji: string;
};

const COLS = "id, name, target_amount, saved_amount, deadline, emoji";
const EMOJIS = ["🎯", "✈️", "🏠", "🚗", "💻", "📱", "🎁", "💍", "🎓", "🛟", "🏖️", "💰"];

function monthlyNeed(g: Goal, today: Date) {
  const remain = g.target_amount - g.saved_amount;
  if (remain <= 0 || !g.deadline) return null;
  const dl = new Date(`${g.deadline}T00:00:00`);
  const days = Math.ceil((dl.getTime() - today.getTime()) / 86400000);
  if (days <= 0) return { late: true, per: 0 };
  const months = Math.max(1, Math.ceil(days / 30));
  return { late: false, per: Math.ceil(remain / months) };
}

function GoalForm({
  goal,
  onClose,
  onSaved,
}: {
  goal: Goal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [emoji, setEmoji] = useState(goal?.emoji ?? "🎯");
  const [target, setTarget] = useState(goal ? String(goal.target_amount) : "");
  const [saved, setSaved] = useState(goal ? String(goal.saved_amount) : "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const t = Number(target);
    if (!name.trim()) return setError("목표 이름을 입력해 주세요");
    if (!t || t <= 0) return setError("목표 금액을 입력해 주세요");
    setBusy(true);
    setError("");
    const row = {
      name: name.trim(),
      emoji,
      target_amount: t,
      saved_amount: Number(saved || 0),
      deadline: deadline || null,
    };
    const res = goal
      ? await supabase.from("goals").update(row).eq("id", goal.id)
      : await supabase.from("goals").insert(row);
    if (res.error) {
      setError(res.error.message);
      setBusy(false);
      return;
    }
    onSaved();
    onClose();
  };

  const remove = async () => {
    if (!goal || !confirm(`'${goal.name}' 목표를 삭제할까요?`)) return;
    const { error: err } = await supabase.from("goals").delete().eq("id", goal.id);
    if (err) return setError(err.message);
    onSaved();
    onClose();
  };

  return (
    <Sheet title={goal ? "목표 수정" : "새 저축 목표"} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${emoji === e
                ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-500/20"
                : "bg-neutral-100 dark:bg-neutral-800"
                }`}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          className={inputCls}
          placeholder="목표 이름 (예: 여행 자금)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={`${inputCls} text-xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="목표 금액"
          value={target ? Number(target).toLocaleString("ko-KR") : ""}
          onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))}
        />
        <input
          className={inputCls}
          inputMode="numeric"
          placeholder="지금까지 모은 금액 (선택)"
          value={saved ? Number(saved).toLocaleString("ko-KR") : ""}
          onChange={(e) => setSaved(e.target.value.replace(/\D/g, ""))}
        />
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">기한 (선택)</p>
          <input
            className={inputCls}
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2 pt-1">
          {goal && (
            <button
              onClick={remove}
              aria-label="삭제"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-500 active:bg-red-100 dark:bg-red-500/15"
            >
              <Trash2 size={20} />
            </button>
          )}
          <button
            onClick={save}
            disabled={busy}
            className={`${primaryBtn} flex-1`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function DepositForm({
  goal,
  onClose,
  onSaved,
}: {
  goal: Goal;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async (sign: 1 | -1) => {
    const a = Number(amount);
    if (!a || a <= 0) return setError("금액을 입력해 주세요");
    setBusy(true);
    const next = Math.max(0, goal.saved_amount + sign * a);
    const { error: err } = await supabase.from("goals").update({ saved_amount: next }).eq("id", goal.id);
    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    onSaved();
    onClose();
  };

  return (
    <Sheet title={`${goal.emoji} ${goal.name}`} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-neutral-500">
          현재 {won(goal.saved_amount)} / 목표 {won(goal.target_amount)}
        </p>
        <input
          className={`${inputCls} text-2xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="금액"
          value={amount ? Number(amount).toLocaleString("ko-KR") : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => apply(-1)}
            disabled={busy}
            className="h-12 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
          >
            출금
          </button>
          <button
            onClick={() => apply(1)}
            disabled={busy}
            className={primaryBtn}
            style={{ backgroundImage: gradient }}
          >
            입금
          </button>
        </div>
        <p className="text-xs text-neutral-500">
          저축 목표의 입출금은 가계부 지출 통계에는 들어가지 않아요.
        </p>
      </div>
    </Sheet>
  );
}

export function GoalsView() {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ goal: Goal | null } | null>(null);
  const [deposit, setDeposit] = useState<Goal | null>(null);
  const [sim, setSim] = useState<Goal | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("goals")
      .select(COLS)
      .order("created_at", { ascending: true });
    if (err) {
      setError("목표를 불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
      setGoals([]);
      return;
    }
    setError("");
    setGoals(
      (data ?? []).map((g) => ({
        ...(g as Goal),
        target_amount: Number(g.target_amount),
        saved_amount: Number(g.saved_amount),
      }))
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500">모으고 싶은 목표를 정하고 진행 상황을 기록해요.</p>
        <button
          onClick={() => setForm({ goal: null })}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
          style={{ backgroundImage: gradient }}
        >
          <Plus size={16} /> 목표 추가
        </button>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {goals === null ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : goals.length === 0 && !error ? (
        <div className={`${card} py-12 text-center text-neutral-500`}>
          <p className="text-3xl">🎯</p>
          <p className="mt-2 text-sm">아직 저축 목표가 없어요</p>
        </div>
      ) : (
        goals.map((g) => {
          const pct = Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100));
          const done = g.saved_amount >= g.target_amount;
          const need = monthlyNeed(g, today);
          return (
            <section key={g.id} className={card}>
              <div className="flex items-start gap-3">
                <Badge emoji={g.emoji} color="#a5b4fc" size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{g.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {g.deadline
                      ? `${new Date(`${g.deadline}T00:00:00`).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}까지`
                      : "기한 없음"}
                  </p>
                </div>
                <button
                  onClick={() => setForm({ goal: g })}
                  aria-label="수정"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
                >
                  <Pencil size={17} />
                </button>
              </div>

              <p className="mt-4 text-2xl font-extrabold tabular-nums">
                {won(g.saved_amount)}
                <span className="ml-2 text-sm font-medium text-neutral-400">
                  / {won(g.target_amount)}
                </span>
              </p>
              <div className="mt-3">
                <ProgressBar value={g.saved_amount} max={g.target_amount} color={done ? "#22c55e" : "#6366f1"} />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">{done ? "🎉 목표를 달성했어요!" : `${pct}%`}</span>
                {!done && (
                  <span className="text-neutral-500">{won(g.target_amount - g.saved_amount)} 남았어요</span>
                )}
              </div>
              {need && (
                <p
                  className={`mt-2 rounded-xl px-3 py-2 text-sm ${need.late
                    ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
                    : "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                    }`}
                >
                  {need.late
                    ? "기한이 지났어요. 기한을 조정해 보세요."
                    : `기한까지 매달 ${won(need.per)}씩 모으면 달성해요`}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setDeposit(g)}
                  className="h-11 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
                >
                  입금 · 출금
                </button>
                <button
                  onClick={() => setSim(g)}
                  className="h-11 rounded-2xl bg-indigo-50 font-semibold text-indigo-700 active:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
                >
                  시뮬레이터
                </button>
              </div>
            </section>
          );
        })
      )}

      {form && (
        <GoalForm
          key={form.goal?.id ?? "new"}
          goal={form.goal}
          onClose={() => setForm(null)}
          onSaved={load}
        />
      )}
      {deposit && (
        <DepositForm
          key={deposit.id}
          goal={deposit}
          onClose={() => setDeposit(null)}
          onSaved={load}
        />
      )}
      {sim && <GoalSimulator key={sim.id} goal={sim} onClose={() => setSim(null)} />}
    </div>
  );
}