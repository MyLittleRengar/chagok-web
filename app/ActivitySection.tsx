"use client";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Chip, card } from "./ui";
import { supabase } from "./lib";

type Log = { id: number; kind: string; title: string; detail: string; created_at: string };

const ICON: Record<string, string> = {
  tx_added: "💳",
  auto_category: "🏷️",
  tx_deleted: "🗑️",
  tx_restored: "♻️",
  rules: "🔧",
};

const FILTERS: { id: string; label: string; kinds: string[] | null }[] = [
  { id: "all", label: "전체", kinds: null },
  { id: "pay", label: "결제·분류", kinds: ["tx_added", "auto_category"] },
  { id: "del", label: "삭제·복구", kinds: ["tx_deleted", "tx_restored"] },
  { id: "rules", label: "규칙", kinds: ["rules"] },
];

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export function ActivitySection() {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(50);
  const [rows, setRows] = useState<Log[] | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  // 90일이 지난 기록은 정리
  useEffect(() => {
    const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
    supabase.from("activity_log").delete().lt("created_at", cutoff).then(() => {});
  }, []);

  const load = useCallback(async () => {
    const f = FILTERS.find((x) => x.id === filter);
    let q = supabase
      .from("activity_log")
      .select("id, kind, title, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (f?.kinds) q = q.in("kind", f.kinds);
    const { data, error: err } = await q;
    if (err) {
      setError(true);
      setRows([]);
      return;
    }
    setError(false);
    setRows((data ?? []) as Log[]);
  }, [filter, limit]);

  useEffect(() => {
    load();
  }, [load, tick]);

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">활동 기록</h2>
        <button
          onClick={() => setTick((n) => n + 1)}
          aria-label="새로고침"
          className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800"
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <p className="mt-1 text-sm text-neutral-500">앱과 웹에서 일어난 일을 서버가 자동으로 남겨요. 90일 뒤 지워져요.</p>

      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <Chip
            key={f.id}
            active={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setLimit(50);
            }}
          >
            {f.label}
          </Chip>
        ))}
      </div>

      {rows === null ? (
        <p className="py-8 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : error ? (
        <p className="py-8 text-center text-sm text-neutral-500">불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">아직 기록이 없어요</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2.5">
                <span className="mt-0.5 text-lg">{ICON[r.kind] ?? "•"}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{r.title}</p>
                  {r.detail && <p className="truncate text-xs text-neutral-500">{r.detail}</p>}
                </div>
                <span className="shrink-0 text-xs text-neutral-400 tabular-nums">{fmt(r.created_at)}</span>
              </li>
            ))}
          </ul>
          {rows.length >= limit && limit < 500 && (
            <button
              onClick={() => setLimit((n) => n + 50)}
              className="mt-2 h-10 w-full rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
            >
              더 보기
            </button>
          )}
        </>
      )}
    </section>
  );
}