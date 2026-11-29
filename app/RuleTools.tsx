"use client";
import { useState } from "react";
import { supabase } from "./lib";

export function RuleTools({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (replaceExisting: boolean) => {
    if (replaceExisting && !window.confirm("이미 분류된 내역도 규칙에 맞으면 카테고리가 바뀌어요. 계속할까요?")) {
      return;
    }
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.rpc("reapply_rules", { replace_existing: replaceExisting });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    const n = Number(data ?? 0);
    setMsg({ ok: true, text: n > 0 ? `${n}건의 카테고리를 바꿨어요` : "바뀐 내역이 없어요" });
    if (n > 0) onDone();
  };

  return (
    <div className="mt-4 space-y-2">
      <p className="text-sm font-semibold">기존 내역에 적용</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => run(false)}
          disabled={busy}
          className="h-11 rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          미분류 내역에 적용
        </button>
        <button
          onClick={() => run(true)}
          disabled={busy}
          className="h-11 rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          모든 내역에 다시 적용
        </button>
      </div>
      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
      )}
    </div>
  );
}