"use client";
import { useCallback, useEffect, useState } from "react";
import { card, inputCls } from "./ui";
import { supabase, won } from "./lib";

type G = { id: string; name: string; emoji: string; account_id: string | null; saved_amount: number };
type A = { id: string; name: string; balance: number; emoji: string };

export function GoalLinks({ onChanged }: { onChanged: () => void }) {
  const [goals, setGoals] = useState<G[] | null>(null);
  const [accs, setAccs] = useState<A[]>([]);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const [g, a] = await Promise.all([
      supabase
        .from("goals")
        .select("id, name, emoji, account_id, saved_amount")
        .order("created_at", { ascending: true }),
      supabase
        .from("accounts")
        .select("id, name, balance, emoji")
        .in("kind", ["bank", "cash", "invest", "other"])
        .order("created_at", { ascending: true }),
    ]);
    setGoals(g.error ? [] : (g.data ?? []).map((r) => ({ ...(r as G), saved_amount: Number(r.saved_amount) })));
    setAccs(a.error ? [] : (a.data ?? []).map((r) => ({ ...(r as A), balance: Number(r.balance) })));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const link = async (g: G, accountId: string) => {
    setErr("");
    const { error } = await supabase
      .from("goals")
      .update({ account_id: accountId || null })
      .eq("id", g.id);
    if (error) return setErr(error.message);
    await load();
    onChanged();
  };

  if (!goals || goals.length === 0) return null;
  const linked = goals.filter((g) => g.account_id).length;

  return (
    <section className={card}>
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
        <div>
          <h2 className="font-bold">자산 계정과 연결</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {linked > 0 ? `${linked}개 목표가 계정 잔액과 연결돼 있어요` : "계정 잔액을 저축액에 자동으로 반영해요"}
          </p>
        </div>
        <span className="text-sm text-indigo-600 dark:text-indigo-300">{open ? "접기" : "열기"}</span>
      </button>

      {open && (
        <div className="mt-3">
          {accs.length === 0 ? (
            <p className="text-sm text-neutral-500">자산 탭에서 은행 계좌나 현금 계정을 먼저 등록해 주세요.</p>
          ) : (
            <ul className="space-y-3">
              {goals.map((g) => {
                const a = accs.find((x) => x.id === g.account_id);
                return (
                  <li key={g.id}>
                    <p className="mb-1 px-1 text-sm font-medium">
                      {g.emoji} {g.name}
                    </p>
                    <select className={inputCls} value={g.account_id ?? ""} onChange={(e) => link(g, e.target.value)}>
                      <option value="">연결 안 함 (직접 입금·출금)</option>
                      {accs.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.emoji} {x.name} · {won(x.balance)}
                        </option>
                      ))}
                    </select>
                    {a && (
                      <p className="mt-1 px-1 text-xs text-neutral-500">
                        {a.name} 잔액 {won(a.balance)}이 저축액으로 자동 반영돼요.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-neutral-500">
            연결한 목표는 계정 잔액을 바꿀 때마다 저축액이 잔액으로 맞춰져요. 연결을 풀면 마지막 금액이 그대로 남아요.
          </p>
          {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
        </div>
      )}
    </section>
  );
}