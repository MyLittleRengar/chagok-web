"use client";
import { useState } from "react";
import { Sheet, gradient, inputCls, primaryBtn } from "./ui";
import { supabase, won } from "./lib";
import { toDateStr } from "./range";
import { AccKind, Account, KINDS, Snap, kindInfo } from "./assets";

const EMOJIS = ["🏦", "💵", "💳", "📈", "🏠", "💰", "🪙", "🏧", "🚗", "🎓", "🛡️", "✨"];
const money = (v: string) => (v === "" ? "" : Number(v).toLocaleString("ko-KR"));
const today = () => toDateStr(new Date());

export function AccountForm({
  acc,
  snaps,
  onClose,
  onSaved,
}: {
  acc: Account | null;
  snaps: Snap[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<AccKind>(acc?.kind ?? "bank");
  const [name, setName] = useState(acc?.name ?? "");
  const [emoji, setEmoji] = useState(acc?.emoji ?? kindInfo("bank").emoji);
  const [balance, setBalance] = useState(acc ? String(acc.balance) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const info = kindInfo(kind);

  const pickKind = (k: AccKind) => {
    if (emoji === kindInfo(kind).emoji) setEmoji(kindInfo(k).emoji);
    setKind(k);
  };

  const save = async () => {
    if (!name.trim()) return setError("이름을 입력해 주세요");
    const bal = Number(balance || 0);
    setBusy(true);
    setError("");

    if (acc) {
      const { error: e1 } = await supabase
        .from("accounts")
        .update({ name: name.trim(), kind, emoji })
        .eq("id", acc.id);
      if (e1) {
        setBusy(false);
        return setError(e1.message);
      }
      if (bal !== acc.balance) {
        const { error: e2 } = await supabase.rpc("set_balance", {
          p_account: acc.id,
          p_balance: bal,
          p_date: today(),
        });
        if (e2) {
          setBusy(false);
          return setError(e2.message);
        }
      }
    } else {
      const { data, error: e1 } = await supabase
        .from("accounts")
        .insert({ name: name.trim(), kind, emoji, balance: bal })
        .select("id")
        .single();
      if (e1 || !data) {
        setBusy(false);
        return setError(e1?.message ?? "저장하지 못했어요");
      }
      const { error: e2 } = await supabase.rpc("set_balance", {
        p_account: data.id as string,
        p_balance: bal,
        p_date: today(),
      });
      if (e2) {
        setBusy(false);
        return setError(e2.message);
      }
    }
    onSaved();
    onClose();
  };

  const remove = async () => {
    if (!acc) return;
    if (!window.confirm(`'${acc.name}'을(를) 삭제할까요? 잔액 기록도 함께 지워져요.`)) return;
    const { error: err } = await supabase.from("accounts").delete().eq("id", acc.id);
    if (err) return setError(err.message);
    onSaved();
    onClose();
  };

  const history = [...snaps].sort((a, b) => (a.snap_date < b.snap_date ? 1 : -1)).slice(0, 6);

  return (
    <Sheet title={acc ? "계정 수정" : "계정 추가"} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map((k) => (
            <button
              key={k.id}
              onClick={() => pickKind(k.id)}
              className={`h-12 rounded-2xl text-xs font-semibold transition ${
                kind === k.id
                  ? "bg-indigo-600 text-white"
                  : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              {k.emoji} {k.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${
                emoji === e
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
          placeholder="이름 (예: 월급 통장, 토스 비상금)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">
            {info.liability ? "남은 금액 (갚아야 할 금액)" : "현재 잔액"}
          </p>
          <input
            className={`${inputCls} text-2xl font-bold tabular-nums`}
            inputMode="numeric"
            placeholder="0"
            value={money(balance)}
            onChange={(e) => setBalance(e.target.value.replace(/\D/g, "").slice(0, 13))}
          />
        </div>

        {acc && history.length > 0 && (
          <div>
            <p className="mb-1 px-1 text-xs font-semibold text-neutral-500">최근 기록</p>
            <ul className="divide-y divide-neutral-100 rounded-2xl bg-neutral-50 px-3 dark:divide-neutral-700 dark:bg-neutral-800/50">
              {history.map((h, i) => {
                const prev = history[i + 1];
                const diff = prev ? h.balance - prev.balance : null;
                return (
                  <li key={h.snap_date} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-neutral-500">{h.snap_date.slice(5).replace("-", "월 ")}일</span>
                    <span className="tabular-nums">
                      {won(h.balance)}
                      {diff !== null && diff !== 0 && (
                        <span className={`ml-2 text-xs ${diff > 0 ? "text-blue-500" : "text-red-500"}`}>
                          {diff > 0 ? "+" : "-"}
                          {won(Math.abs(diff))}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2 pt-1">
          {acc && (
            <button
              onClick={remove}
              className="h-12 shrink-0 rounded-2xl bg-red-50 px-4 text-sm font-semibold text-red-500 active:bg-red-100 dark:bg-red-500/15"
            >
              삭제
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

export function BulkUpdate({
  accounts,
  onClose,
  onSaved,
}: {
  accounts: Account[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(accounts.map((a) => [a.id, String(a.balance)]))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const changed = accounts.filter((a) => Number(vals[a.id] || 0) !== a.balance);

  const save = async () => {
    if (changed.length === 0) return onClose();
    setBusy(true);
    setError("");
    const res = await Promise.all(
      changed.map((a) =>
        supabase.rpc("set_balance", { p_account: a.id, p_balance: Number(vals[a.id] || 0), p_date: today() })
      )
    );
    setBusy(false);
    const bad = res.find((r) => r.error);
    if (bad?.error) return setError(bad.error.message);
    onSaved();
    onClose();
  };

  return (
    <Sheet title="잔액 한번에 갱신" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-neutral-500">바뀐 계정의 잔액만 오늘 날짜로 기록돼요.</p>
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="text-xl">{a.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.name}</p>
                <p className="text-xs text-neutral-500">{kindInfo(a.kind).label}</p>
              </div>
              <input
                className="h-10 w-36 rounded-xl bg-neutral-100 px-3 text-right text-base tabular-nums outline-none ring-1 ring-transparent focus:ring-indigo-500 dark:bg-neutral-800"
                inputMode="numeric"
                value={money(vals[a.id] ?? "")}
                onChange={(e) =>
                  setVals((p) => ({ ...p, [a.id]: e.target.value.replace(/\D/g, "").slice(0, 13) }))
                }
              />
            </li>
          ))}
        </ul>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          onClick={save}
          disabled={busy}
          className={`${primaryBtn} w-full`}
          style={{ backgroundImage: gradient }}
        >
          {busy ? "저장 중..." : changed.length > 0 ? `${changed.length}개 계정 저장` : "닫기"}
        </button>
      </div>
    </Sheet>
  );
}