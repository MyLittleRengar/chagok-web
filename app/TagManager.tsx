"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { fetchAll, parseTags, supabase, won } from "./lib";

type Row = { tags: string[] | null; amount: number; type: string };
type TagRow = { name: string; n: number; sum: number };

export function TagManager({ onChanged }: { onChanged: () => void }) {
  const [tags, setTags] = useState<TagRow[] | null>(null);
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<TagRow | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const res = await fetchAll<Row>((f, t) =>
      supabase
        .from("transactions")
        .select("tags, amount, type")
        .is("deleted_at", null)
        .neq("tags", "{}")
        .order("id")
        .range(f, t)
    );
    if (res.error) {
      setMsg("불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
      setTags([]);
      return;
    }
    const m = new Map<string, TagRow>();
    for (const r of res.data) {
      for (const g of r.tags ?? []) {
        const v = m.get(g) ?? { name: g, n: 0, sum: 0 };
        v.n += 1;
        if (r.type === "expense") v.sum += Number(r.amount);
        m.set(g, v);
      }
    }
    setMsg("");
    setTags([...m.values()].sort((a, b) => b.n - a.n));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = (t: TagRow) => {
    setEditing(t);
    setName(t.name);
    setErr("");
  };

  const rename = async () => {
    if (!editing) return;
    const next = parseTags(name)[0];
    if (!next) return setErr("새 이름을 입력해 주세요");
    if (next === editing.name) return setEditing(null);
    if (tags?.some((t) => t.name === next) && !window.confirm(`이미 있는 #${next} 태그와 합쳐져요. 계속할까요?`)) {
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("rename_tag", { old_tag: editing.name, new_tag: next });
    setBusy(false);
    if (error) return setErr(error.message);
    setEditing(null);
    await load();
    onChanged();
  };

  const remove = async (t: TagRow) => {
    if (!window.confirm(`#${t.name} 태그를 ${t.n}건의 내역에서 지울까요? 내역은 그대로 남아요.`)) return;
    const { error } = await supabase.rpc("delete_tag", { tag_name: t.name });
    if (error) return setMsg(error.message);
    await load();
    onChanged();
  };

  return (
    <section className={card}>
      <h2 className="font-bold">태그 관리</h2>
      <p className="mt-1 text-sm text-neutral-500">이름을 바꾸거나 합치고, 쓰지 않는 태그를 지워요.</p>
      {msg && <p className="mt-2 text-sm text-red-500">{msg}</p>}
      {tags === null ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : tags.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">태그를 붙인 내역이 없어요</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
          {tags.map((t) => (
            <li key={t.name} className="flex items-center gap-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-indigo-600 dark:text-indigo-300">#{t.name}</p>
                <p className="text-xs text-neutral-500 tabular-nums">
                  {t.n}건{t.sum > 0 ? ` · 지출 ${won(t.sum)}` : ""}
                </p>
              </div>
              <button
                onClick={() => open(t)}
                aria-label={`#${t.name} 이름 바꾸기`}
                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
              >
                <Pencil size={17} />
              </button>
              <button
                onClick={() => remove(t)}
                aria-label={`#${t.name} 삭제`}
                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
              >
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Sheet title={`#${editing.name}`} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <p className="text-sm text-neutral-500">
              새 이름을 입력하세요. 이미 있는 태그 이름으로 바꾸면 하나로 합쳐져요.
            </p>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            {err && <p className="text-sm text-red-500">{err}</p>}
            <button
              onClick={rename}
              disabled={busy}
              className={`${primaryBtn} w-full`}
              style={{ backgroundImage: gradient }}
            >
              {busy ? "바꾸는 중..." : "이름 바꾸기"}
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}