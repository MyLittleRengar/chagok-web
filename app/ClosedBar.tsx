"use client";
import { useState } from "react";
import { Lock } from "lucide-react";

export function ClosedBar({
  closed,
  canClose,
  onToggle,
}: {
  closed: boolean;
  canClose: boolean;
  onToggle: () => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async () => {
    if (!closed && !window.confirm("이 기간을 마감할까요? 마감한 기간의 내역을 바꾸려 하면 확인 창이 떠요.")) return;
    setBusy(true);
    setErr("");
    const e = await onToggle();
    setBusy(false);
    if (e) setErr(e);
  };

  if (!closed && !canClose) return null;

  return (
    <div className="mb-4">
      {closed ? (
        <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20">
          <Lock size={16} className="shrink-0" />
          <p className="flex-1 text-sm font-medium">마감한 기간이에요. 내역을 바꾸려면 한 번 더 확인해요.</p>
          <button
            onClick={run}
            disabled={busy}
            className="h-8 shrink-0 rounded-full bg-white px-3 text-xs font-semibold ring-1 ring-amber-300 dark:bg-neutral-900 dark:ring-amber-500/30"
          >
            마감 해제
          </button>
        </div>
      ) : (
        <button
          onClick={run}
          disabled={busy}
          className="flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-neutral-600 ring-1 ring-black/5 active:bg-neutral-100 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-white/10"
        >
          <Lock size={14} /> 이 기간 마감하기
        </button>
      )}
      {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
    </div>
  );
}