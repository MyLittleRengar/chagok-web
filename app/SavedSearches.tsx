"use client";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, X } from "lucide-react";
import { Sheet, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";

export type SearchState = {
  q: string;
  filter: string;
  cat: string;
  tag: string;
  from: string;
  to: string;
  min: string;
  max: string;
  sort: string;
  scope: "month" | "all";
};

type Saved = { id: string; name: string; params: SearchState };

const DEFAULT: SearchState = {
  q: "",
  filter: "all",
  cat: "",
  tag: "",
  from: "",
  to: "",
  min: "",
  max: "",
  sort: "date",
  scope: "month",
};

const isActive = (s: SearchState) =>
  !!(s.q || s.filter !== "all" || s.cat || s.tag || s.from || s.to || s.min || s.max || s.sort !== "date" || s.scope !== "month");

export function SavedSearches({
  current,
  onApply,
}: {
  current: SearchState;
  onApply: (s: SearchState) => void;
}) {
  const [list, setList] = useState<Saved[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("saved_searches")
      .select("id, name, params")
      .order("created_at", { ascending: true });
    if (error) return;
    setList(
      (data ?? []).map((r) => ({
        id: r.id as string,
        name: r.name as string,
        params: { ...DEFAULT, ...(r.params as Partial<SearchState>) },
      }))
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    const n = name.trim();
    if (!n) return setErr("이름을 입력해 주세요");
    setBusy(true);
    setErr("");
    const { error } = await supabase.from("saved_searches").insert({ name: n.slice(0, 30), params: current });
    setBusy(false);
    if (error) return setErr(error.message);
    setOpen(false);
    setName("");
    load();
  };

  const remove = async (id: string) => {
    await supabase.from("saved_searches").delete().eq("id", id);
    load();
  };

  const canSave = isActive(current);
  if (list.length === 0 && !canSave) return null;

  return (
    <>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <Bookmark size={15} className="shrink-0 text-neutral-400" />
        {list.map((s) => (
          <span
            key={s.id}
            className="flex h-9 shrink-0 items-center rounded-full bg-indigo-50 text-sm font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
          >
            <button onClick={() => onApply(s.params)} className="h-full pl-3.5 pr-1.5">
              {s.name}
            </button>
            <button
              onClick={() => remove(s.id)}
              aria-label={`${s.name} 삭제`}
              className="flex h-full w-8 items-center justify-center opacity-60 active:opacity-100"
            >
              <X size={13} />
            </button>
          </span>
        ))}
        {canSave && (
          <button
            onClick={() => {
              setName(current.q.trim().slice(0, 30));
              setErr("");
              setOpen(true);
            }}
            className="h-9 shrink-0 rounded-full bg-white px-3.5 text-sm font-medium ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10"
          >
            + 지금 조건 저장
          </button>
        )}
      </div>

      {open && (
        <Sheet title="검색 조건 저장" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <input
              className={inputCls}
              placeholder="이름 (예: 카페 5천원 이상)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            {err && <p className="text-sm text-red-500">{err}</p>}
            <button onClick={save} disabled={busy} className={`${primaryBtn} w-full`} style={{ backgroundImage: gradient }}>
              {busy ? "저장 중..." : "저장"}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}