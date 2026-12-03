"use client";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { card } from "./ui";
import { supabase } from "./lib";

type Row = { id: number; source: "web" | "app"; message: string; detail: string; created_at: string };

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export function ErrorSection() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);

  // 30일이 지난 기록은 정리
  useEffect(() => {
    const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
    supabase.from("error_log").delete().lt("created_at", cutoff).then(() => {});
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("error_log")
      .select("id, source, message, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setFailed(true);
      setRows([]);
      return;
    }
    setFailed(false);
    setRows((data ?? []) as Row[]);
  }, []);

  useEffect(() => {
    load();
  }, [load, tick]);

  const clear = async () => {
    if (!window.confirm("오류 기록을 모두 지울까요?")) return;
    await supabase.from("error_log").delete().gt("id", 0);
    setTick((n) => n + 1);
  };

  const test = () => {
    setTimeout(() => {
      throw new Error("테스트 오류 (설정 화면에서 만든 것)");
    }, 0);
    setTimeout(() => setTick((n) => n + 1), 1500);
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">오류 기록</h2>
        <button
          onClick={() => setTick((n) => n + 1)}
          aria-label="새로고침"
          className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800"
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <p className="mt-1 text-sm text-neutral-500">웹의 처리되지 않은 오류와 앱의 강제 종료를 모아 둬요. 30일 뒤 지워져요.</p>

      {rows === null ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : failed ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">기록된 오류가 없어요 👍</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
          {rows.map((r) => (
            <li key={r.id} className="py-2.5">
              <details>
                <summary className="flex cursor-pointer list-none items-start gap-2">
                  <span
                    className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      r.source === "app"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                    }`}
                  >
                    {r.source === "app" ? "앱" : "웹"}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-sm">{r.message}</span>
                  <span className="shrink-0 text-xs text-neutral-400 tabular-nums">{fmt(r.created_at)}</span>
                </summary>
                {r.detail && (
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-neutral-50 p-3 text-[11px] text-neutral-600 dark:bg-neutral-800/60 dark:text-neutral-300">
                    {r.detail}
                  </pre>
                )}
              </details>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={test}
          className="h-10 rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
        >
          테스트 오류 만들기
        </button>
        <button
          onClick={clear}
          disabled={!rows || rows.length === 0}
          className="h-10 rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 disabled:opacity-40 dark:bg-neutral-800"
        >
          모두 지우기
        </button>
      </div>
    </section>
  );
}