"use client";
import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { gradient, inputCls, primaryBtn } from "./ui";
import { Tx, supabase, won } from "./lib";

type Split = { id: string; person: string; amount: number; received: boolean };

export function SplitPanel({
  tx,
  onChanged,
  onHas,
}: {
  tx: Tx;
  onChanged: () => void;
  onHas: (b: boolean) => void;
}) {
  const [list, setList] = useState<Split[] | null>(null);
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(2);
  const [rows, setRows] = useState<{ person: string; amount: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("splits")
      .select("id, person, amount, received")
      .eq("tx_id", tx.id)
      .order("created_at", { ascending: true });
    if (error) {
      setList([]);
      return;
    }
    const l = (data ?? []).map((r) => ({ ...(r as Split), amount: Number(r.amount) }));
    setList(l);
    onHas(l.length > 0);
  }, [tx.id, onHas]);

  useEffect(() => {
    load();
  }, [load]);

  const build = (people: number) => {
    const share = Math.floor(tx.amount / people);
    setRows(Array.from({ length: people - 1 }, (_, i) => ({ person: `친구${i + 1}`, amount: String(share) })));
  };

  const create = async () => {
    const people = rows.map((r) => ({ person: r.person.trim(), amount: Number(r.amount || 0) }));
    if (people.some((p) => !p.person)) return setErr("이름을 입력해 주세요");
    if (people.some((p) => p.amount <= 0)) return setErr("받을 금액을 입력해 주세요");
    const total = people.reduce((s, p) => s + p.amount, 0);
    if (total >= tx.amount) return setErr("받을 금액의 합은 결제 금액보다 작아야 해요");
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("apply_split", { p_tx: tx.id, p_people: people });
    setBusy(false);
    if (error) return setErr(error.message);
    onChanged();
  };

  const cancel = async () => {
    if (!window.confirm("정산을 취소할까요? 내 지출이 원래 결제 금액으로 돌아가요.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("cancel_split", { p_tx: tx.id });
    setBusy(false);
    if (error) return setErr(error.message);
    onChanged();
  };

  const toggle = async (s: Split) => {
    const { error } = await supabase
      .from("splits")
      .update({ received: !s.received, received_at: s.received ? null : new Date().toISOString() })
      .eq("id", s.id);
    if (error) return setErr(error.message);
    load();
  };

  if (list === null) return null;

  // 이미 정산이 연결된 내역
  if (list.length > 0) {
    const owed = list.reduce((s, x) => s + x.amount, 0);
    return (
      <div className="rounded-2xl bg-indigo-50 p-3 dark:bg-indigo-500/10">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
          <Users size={15} /> 정산이 연결된 내역이에요
        </p>
        <p className="mt-1 text-xs text-neutral-600 tabular-nums dark:text-neutral-300">
          원래 결제 {won(tx.amount + owed)} · 내 몫 {won(tx.amount)} · 받을 돈 {won(owed)}
        </p>
        <ul className="mt-2 divide-y divide-indigo-100 dark:divide-indigo-500/20">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
              <button
                onClick={() => toggle(s)}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs ${
                  s.received ? "border-emerald-500 bg-emerald-500 text-white" : "border-neutral-300 dark:border-neutral-600"
                }`}
                aria-label={s.received ? "받음 취소" : "받음으로 표시"}
              >
                {s.received && "✓"}
              </button>
              <span className="min-w-0 flex-1 truncate">{s.person}</span>
              <span className={`tabular-nums ${s.received ? "text-neutral-400 line-through" : "font-semibold"}`}>
                {won(s.amount)}
              </span>
            </li>
          ))}
        </ul>
        {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
        <button onClick={cancel} disabled={busy} className="mt-2 text-sm font-medium text-red-500">
          정산 취소
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => {
          setN(2);
          build(2);
          setErr("");
          setOpen(true);
        }}
        className="flex items-center gap-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-300"
      >
        <Users size={15} /> 더치페이로 나누기
      </button>
    );
  }

  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div className="space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
      <p className="text-sm font-semibold">나 포함 몇 명이서 나눴나요?</p>
      <div className="flex flex-wrap gap-2">
        {[2, 3, 4, 5, 6].map((c) => (
          <button
            key={c}
            onClick={() => {
              setN(c);
              build(c);
            }}
            className={`h-9 rounded-full px-4 text-sm font-medium ${
              n === c ? "bg-indigo-600 text-white" : "bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10"
            }`}
          >
            {c}명
          </button>
        ))}
      </div>
      <p className="text-xs text-neutral-500">받을 사람의 이름과 금액을 확인하세요. 받을 금액만큼 내 지출이 줄어요.</p>
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          <input
            className={`${inputCls} h-11 flex-1`}
            value={r.person}
            onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, person: e.target.value } : x)))}
          />
          <input
            className={`${inputCls} h-11 w-32 text-right tabular-nums`}
            inputMode="numeric"
            value={r.amount ? Number(r.amount).toLocaleString("ko-KR") : ""}
            onChange={(e) =>
              setRows((p) => p.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/\D/g, "") } : x)))
            }
          />
        </div>
      ))}
      <p className="text-sm tabular-nums">
        내 몫 <b>{won(Math.max(0, tx.amount - total))}</b>
        <span className="text-neutral-500"> · 받을 돈 {won(total)}</span>
      </p>
      {err && <p className="text-sm text-red-500">{err}</p>}
      <div className="flex gap-2">
        <button
          onClick={() => setOpen(false)}
          className="h-11 flex-1 rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 dark:bg-neutral-800"
        >
          취소
        </button>
        <button
          onClick={create}
          disabled={busy}
          className={`${primaryBtn} h-11 flex-1`}
          style={{ backgroundImage: gradient }}
        >
          {busy ? "저장 중..." : "정산 만들기"}
        </button>
      </div>
    </div>
  );
}