"use client";
import { useEffect, useState } from "react";
import { StickyNote } from "lucide-react";
import { card } from "./ui";
import { periodKey } from "./budget";
import { YM, supabase } from "./lib";

export function NoteCard({ ym }: { ym: YM }) {
  const key = periodKey(ym);
  const [loaded, setLoaded] = useState<{ key: string; saved: string } | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [showPast, setShowPast] = useState(false);
  const [past, setPast] = useState<{ period: string; body: string }[] | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await supabase
        .from("period_notes")
        .select("body")
        .eq("period", key)
        .maybeSingle();
      if (!alive) return;
      const body = error ? "" : ((data?.body as string | undefined) ?? "");
      setText(body);
      setLoaded({ key, saved: body });
      setState("idle");
    })();
    return () => {
      alive = false;
    };
  }, [key]);

  useEffect(() => {
    if (!showPast || past !== null) return;
    let alive = true;
    (async () => {
      const { data, error } = await supabase
        .from("period_notes")
        .select("period, body")
        .neq("period", key)
        .order("period", { ascending: false })
        .limit(12);
      if (!alive) return;
      setPast(error ? [] : ((data ?? []) as { period: string; body: string }[]));
    })();
    return () => {
      alive = false;
    };
  }, [showPast, past, key]);

  const ready = loaded?.key === key;
  const dirty = ready && text.trim() !== loaded.saved;

  const save = async () => {
    const body = text.trim();
    setState("saving");
    const res = body
      ? await supabase.from("period_notes").upsert({ period: key, body }, { onConflict: "user_id,period" })
      : await supabase.from("period_notes").delete().eq("period", key);
    if (res.error) return setState("error");
    setText(body);
    setLoaded({ key, saved: body });
    setPast(null);
    setState("saved");
  };

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-bold">
        <StickyNote size={18} className="text-indigo-500" /> {ym.m + 1}월 회고
      </h2>
      <textarea
        value={text}
        maxLength={500}
        rows={3}
        disabled={!ready}
        onChange={(e) => {
          setText(e.target.value);
          setState("idle");
        }}
        placeholder="이번 달은 어땠나요? 잘한 점이나 다음 달 다짐을 적어 보세요"
        className="mt-3 w-full resize-none rounded-2xl bg-neutral-100 p-3 text-base outline-none ring-1 ring-transparent focus:ring-indigo-500 dark:bg-neutral-800"
      />
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-neutral-500">
        <span>
          {state === "saved" ? "저장했어요" : state === "error" ? "저장하지 못했어요" : `${text.length}/500`}
        </span>
        <button
          onClick={save}
          disabled={!dirty || state === "saving"}
          className="h-9 rounded-full bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          {state === "saving" ? "저장 중..." : "저장"}
        </button>
      </div>
      <button
        onClick={() => setShowPast((v) => !v)}
        className="mt-3 text-sm font-medium text-indigo-600 dark:text-indigo-300"
      >
        {showPast ? "지난 회고 닫기" : "지난 회고 보기"}
      </button>
      {showPast &&
        (past === null ? (
          <p className="mt-2 text-sm text-neutral-500">불러오는 중...</p>
        ) : past.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">아직 남긴 회고가 없어요</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {past.map((n) => (
              <li key={n.period} className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/60">
                <p className="text-xs font-semibold text-neutral-500">
                  {n.period.slice(0, 4)}년 {Number(n.period.slice(5))}월
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{n.body}</p>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}