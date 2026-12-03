"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Chip, card } from "./ui";
import { supabase, won } from "./lib";

type Row = {
  id: string;
  person: string;
  amount: number;
  received: boolean;
  received_at: string | null;
  merchant: string;
  date: string;
};

const fmt = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" });

export function SettlementsView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<"open" | "done">("open");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("splits")
      .select("id, person, amount, received, received_at, created_at, tx:transactions(merchant, occurred_at)")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) {
      setFailed(true);
      setRows([]);
      return;
    }
    setFailed(false);
    setRows(
      (data ?? []).map((r) => {
        const t = (Array.isArray(r.tx) ? r.tx[0] : r.tx) as { merchant?: string; occurred_at?: string } | null;
        return {
          id: r.id as string,
          person: r.person as string,
          amount: Number(r.amount),
          received: !!r.received,
          received_at: (r.received_at as string | null) ?? null,
          merchant: t?.merchant ?? "삭제된 내역",
          date: t?.occurred_at ?? (r.created_at as string),
        };
      })
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (r: Row) => {
    const { error } = await supabase
      .from("splits")
      .update({ received: !r.received, received_at: r.received ? null : new Date().toISOString() })
      .eq("id", r.id);
    if (!error) load();
  };

  const d = useMemo(() => {
    const all = rows ?? [];
    const open = all.filter((r) => !r.received);
    const byPerson = new Map<string, number>();
    for (const r of open) byPerson.set(r.person, (byPerson.get(r.person) ?? 0) + r.amount);
    return {
      open,
      done: all.filter((r) => r.received),
      owed: open.reduce((s, r) => s + r.amount, 0),
      people: [...byPerson.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [rows]);

  const list = mode === "open" ? d.open : d.done;

  return (
    <div className="fade-in space-y-4">
      {rows === null ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : failed ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : (
        <>
          <section className={card}>
            <p className="text-xs text-neutral-500">아직 못 받은 돈</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{won(d.owed)}</p>
            {d.people.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {d.people.map(([name, sum]) => (
                  <span
                    key={name}
                    className="rounded-full bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  >
                    {name} {won(sum)}
                  </span>
                ))}
              </div>
            )}
          </section>

          <div className="flex gap-2">
            <Chip active={mode === "open"} onClick={() => setMode("open")}>
              받을 돈 {d.open.length}
            </Chip>
            <Chip active={mode === "done"} onClick={() => setMode("done")}>
              받은 돈 {d.done.length}
            </Chip>
          </div>

          <section className={card}>
            {list.length === 0 ? (
              <div className="py-10 text-center text-neutral-500">
                <p className="text-3xl">{mode === "open" ? "🎉" : "🧾"}</p>
                <p className="mt-2 text-sm">
                  {mode === "open"
                    ? "받을 돈이 없어요. 내역 수정 창의 '더치페이로 나누기'로 정산을 만들어 보세요."
                    : "받은 기록이 없어요"}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {list.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <button
                      onClick={() => toggle(r)}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm ${
                        r.received
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-neutral-300 dark:border-neutral-600"
                      }`}
                      aria-label={r.received ? "받음 취소" : "받음으로 표시"}
                    >
                      {r.received && "✓"}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.person}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {r.merchant} · {fmt(r.date)}
                        {r.received && r.received_at ? ` · ${fmt(r.received_at)} 받음` : ""}
                      </p>
                    </div>
                    <p className={`shrink-0 font-semibold tabular-nums ${r.received ? "text-neutral-400" : ""}`}>
                      {won(r.amount)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}