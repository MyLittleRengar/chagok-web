"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { card, gradient, inputCls, primaryBtn } from "./ui";
import { Alias, fetchAll, supabase } from "./lib";

type Row = { merchant: string };

export function AliasSection({
  aliases,
  onChanged,
}: {
  aliases: Alias[];
  onChanged: () => void;
}) {
  const [kw, setKw] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [names, setNames] = useState<string[] | null>(null);

  // 최근 1년의 가맹점 이름 (비슷한 이름 추천용)
  useEffect(() => {
    let alive = true;
    (async () => {
      const start = new Date();
      start.setFullYear(start.getFullYear() - 1);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("merchant")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setNames(res.error ? [] : [...new Set(res.data.map((r) => r.merchant))]);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const suggestions = useMemo(() => {
    if (!names) return [];
    const have = new Set(aliases.map((a) => a.keyword.toLowerCase()));
    const groups = new Map<string, Set<string>>();
    for (const n of names) {
      if (n === "확인 필요") continue;
      const token = n.trim().split(/\s+/)[0];
      if (token.length < 2) continue;
      if (!groups.has(token)) groups.set(token, new Set());
      groups.get(token)!.add(n);
    }
    return [...groups.entries()]
      .filter(([token, set]) => set.size >= 2 && !have.has(token.toLowerCase()))
      .sort((a, b) => b[1].size - a[1].size)
      .slice(0, 5)
      .map(([token, set]) => ({ token, count: set.size }));
  }, [names, aliases]);

  const add = async (keyword: string, alias: string) => {
    const k = keyword.trim();
    const a = alias.trim();
    if (!k || !a) return setMsg("키워드와 별칭을 모두 입력해 주세요");
    const { error } = await supabase
      .from("merchant_aliases")
      .upsert({ keyword: k, alias: a }, { onConflict: "user_id,keyword" });
    if (error) return setMsg(error.message);
    setMsg("");
    setKw("");
    setName("");
    onChanged();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("merchant_aliases").delete().eq("id", id);
    if (error) return setMsg(error.message);
    onChanged();
  };

  return (
    <section className={card}>
      <h2 className="font-bold">가맹점 별칭</h2>
      <p className="mt-1 text-sm text-neutral-500">
        이름에 키워드가 들어 있는 가맹점을 하나의 이름으로 보여주고 검색해요. 예) 스타벅스 → 스타벅스
      </p>

      {suggestions.length > 0 && (
        <div className="mt-4 rounded-2xl bg-indigo-50 p-3 dark:bg-indigo-500/10">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Sparkles size={14} /> 비슷한 이름이 여러 개예요
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.token}
                onClick={() => add(s.token, s.token)}
                className="h-9 rounded-full bg-white px-3 text-sm font-medium ring-1 ring-indigo-200 active:bg-indigo-100 dark:bg-neutral-900 dark:ring-indigo-500/30"
              >
                {s.token} <span className="text-xs text-neutral-500">{s.count}곳 묶기</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {aliases.length > 0 && (
        <ul className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
          {aliases.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{a.keyword}</span>
              <span className="shrink-0 text-neutral-400">→</span>
              <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-xs dark:bg-neutral-800">
                {a.alias}
              </span>
              <button
                onClick={() => remove(a.id)}
                aria-label="별칭 삭제"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
        <input
          className={inputCls.replace("bg-neutral-100", "bg-white")}
          placeholder="키워드 (예: 스타벅스)"
          value={kw}
          onChange={(e) => setKw(e.target.value)}
        />
        <input
          className={inputCls.replace("bg-neutral-100", "bg-white")}
          placeholder="보여줄 이름 (예: 스타벅스)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          onClick={() => add(kw, name)}
          className={`${primaryBtn} flex w-full items-center justify-center gap-1.5`}
          style={{ backgroundImage: gradient }}
        >
          <Plus size={18} /> 별칭 추가
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-red-500">{msg}</p>}
    </section>
  );
}