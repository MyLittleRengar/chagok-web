"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { Badge, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, fetchAll, parseTags, supabase, won } from "./lib";

type Item = {
  id: string;
  year: number;
  name: string;
  amount: number;
  link_kind: "category" | "tag";
  link_value: string;
  emoji: string;
};
type TxRow = { amount: number; category_id: string | null; tags: string[] | null };

const EMOJIS = ["✈️", "🎁", "💐", "🏠", "🎓", "🏥", "🚗", "📺", "🎄", "🛍️", "💍", "🎯"];

function AnnualForm({
  item,
  year,
  cats,
  tagList,
  onClose,
  onSaved,
}: {
  item: Item | null;
  year: number;
  cats: Cat[];
  tagList: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [emoji, setEmoji] = useState(item?.emoji ?? "🎯");
  const [amount, setAmount] = useState(item ? String(item.amount) : "");
  const [kind, setKind] = useState<"category" | "tag">(item?.link_kind ?? "tag");
  const [catId, setCatId] = useState(item?.link_kind === "category" ? item.link_value : "");
  const [tag, setTag] = useState(item?.link_kind === "tag" ? `#${item.link_value}` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const amt = Number(amount);
    const value = kind === "category" ? catId : (parseTags(tag)[0] ?? "");
    if (!name.trim()) return setError("이름을 입력해 주세요");
    if (!amt || amt <= 0) return setError("금액을 입력해 주세요");
    if (!value) return setError(kind === "category" ? "카테고리를 선택해 주세요" : "연결할 태그를 입력해 주세요");

    setBusy(true);
    setError("");
    const row = { name: name.trim(), emoji, amount: amt, link_kind: kind, link_value: value };
    const res = item
      ? await supabase.from("annual_budgets").update(row).eq("id", item.id)
      : await supabase.from("annual_budgets").insert({ ...row, year });
    if (res.error) {
      setError(res.error.message);
      setBusy(false);
      return;
    }
    onSaved();
    onClose();
  };

  const remove = async () => {
    if (!item || !window.confirm(`'${item.name}' 연간 예산을 삭제할까요?`)) return;
    const { error: err } = await supabase.from("annual_budgets").delete().eq("id", item.id);
    if (err) return setError(err.message);
    onSaved();
    onClose();
  };

  return (
    <Sheet title={item ? "연간 예산 수정" : `${year}년 연간 예산`} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${
                emoji === e
                  ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-500/20"
                  : "bg-neutral-100 dark:bg-neutral-800"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          className={inputCls}
          placeholder="이름 (예: 여행, 경조사)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={`${inputCls} text-xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="1년 예산"
          value={amount ? Number(amount).toLocaleString("ko-KR") : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
        />
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">어떤 지출을 이 예산에 쌓을까요?</p>
          <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
            {(
              [
                { id: "tag", label: "태그" },
                { id: "category", label: "카테고리" },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                onClick={() => setKind(o.id)}
                className={`h-10 rounded-xl text-sm font-semibold transition ${
                  kind === o.id ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        {kind === "category" ? (
          <select className={inputCls} value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">카테고리 선택</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input
              className={inputCls}
              list="annual-tags"
              placeholder="태그 (예: #여행)"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
            />
            <datalist id="annual-tags">
              {tagList.map((g) => (
                <option key={g} value={`#${g}`} />
              ))}
            </datalist>
            <p className="text-xs text-neutral-500">
              해당 태그를 붙인 지출이 {year}년 안에서 자동으로 이 예산에 쌓여요.
            </p>
          </>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2 pt-1">
          {item && (
            <button
              onClick={remove}
              className="h-12 shrink-0 rounded-2xl bg-red-50 px-4 text-sm font-semibold text-red-500 active:bg-red-100 dark:bg-red-500/15"
            >
              삭제
            </button>
          )}
          <button
            onClick={save}
            disabled={busy}
            className={`${primaryBtn} flex-1`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

export function AnnualBudgetView({ cats }: { cats: Cat[] }) {
  const nowYear = useMemo(() => new Date().getFullYear(), []);
  const [year, setYear] = useState(nowYear);
  const [loaded, setLoaded] = useState<{ year: number; items: Item[]; rows: TxRow[]; error: boolean } | null>(null);
  const [form, setForm] = useState<{ item: Item | null } | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [a, b] = await Promise.all([
        supabase
          .from("annual_budgets")
          .select("id, year, name, amount, link_kind, link_value, emoji")
          .eq("year", year)
          .order("created_at", { ascending: true }),
        fetchAll<TxRow>((f, t) =>
          supabase
            .from("transactions")
            .select("amount, category_id, tags")
            .eq("type", "expense")
            .is("deleted_at", null)
            .gte("occurred_at", new Date(year, 0, 1).toISOString())
            .lt("occurred_at", new Date(year + 1, 0, 1).toISOString())
            .order("id")
            .range(f, t)
        ),
      ]);
      if (!alive) return;
      setLoaded({
        year,
        items: a.error ? [] : (a.data ?? []).map((r) => ({ ...(r as Item), amount: Number(r.amount) })),
        rows: b.error ? [] : b.data,
        error: !!(a.error || b.error),
      });
    })();
    return () => {
      alive = false;
    };
  }, [year, tick]);

  const ready = loaded?.year === year;

  const frac = useMemo(() => {
    if (year < nowYear) return 1;
    if (year > nowYear) return 0;
    const a = new Date(year, 0, 1).getTime();
    const b = new Date(year + 1, 0, 1).getTime();
    return (Date.now() - a) / (b - a);
  }, [year, nowYear]);

  const calc = useMemo(() => {
    if (!ready || !loaded) return null;
    const catName = new Map(cats.map((c) => [c.id, c.name]));
    const list = loaded.items.map((it) => {
      const spent = loaded.rows.reduce((s, r) => {
        const hit = it.link_kind === "category" ? r.category_id === it.link_value : (r.tags ?? []).includes(it.link_value);
        return hit ? s + Number(r.amount) : s;
      }, 0);
      const label =
        it.link_kind === "category" ? `카테고리 · ${catName.get(it.link_value) ?? "삭제된 카테고리"}` : `태그 · #${it.link_value}`;
      return { it, spent, label };
    });
    const tags = [...new Set(loaded.rows.flatMap((r) => r.tags ?? []))].sort();
    const total = list.reduce((s, x) => s + x.it.amount, 0);
    const spentTotal = list.reduce((s, x) => s + x.spent, 0);
    return { list, tags, total, spentTotal };
  }, [ready, loaded, cats]);

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <button className={btn} onClick={() => setYear(year - 1)} aria-label="이전 해">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-16 text-center text-sm font-semibold tabular-nums">{year}년</span>
          <button className={btn} onClick={() => setYear(year + 1)} aria-label="다음 해">
            <ChevronRight size={18} />
          </button>
        </div>
        <button
          onClick={() => setForm({ item: null })}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
          style={{ backgroundImage: gradient }}
        >
          <Plus size={16} /> 항목 추가
        </button>
      </div>

      {!ready ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : loaded?.error || !calc ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : calc.list.length === 0 ? (
        <div className={`${card} py-12 text-center text-neutral-500`}>
          <p className="text-3xl">🗓️</p>
          <p className="mt-2 text-sm">{year}년 연간 예산이 없어요. 여행, 경조사처럼 큰 지출을 미리 정해 보세요.</p>
        </div>
      ) : (
        <>
          <section className={card}>
            <p className="text-xs text-neutral-500">{year}년 연간 예산 합계</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">
              {won(calc.spentTotal)}
              <span className="ml-2 text-base font-medium text-neutral-400">/ {won(calc.total)}</span>
            </p>
            <div className="mt-3">
              <ProgressBar value={calc.spentTotal} max={calc.total} />
            </div>
            <p className="mt-2 text-sm text-neutral-500">
              {calc.total >= calc.spentTotal
                ? `${won(calc.total - calc.spentTotal)} 남았어요`
                : `${won(calc.spentTotal - calc.total)} 초과했어요`}
            </p>
          </section>

          {calc.list.map(({ it, spent, label }) => {
            const pct = Math.round((spent / it.amount) * 100);
            const fast = year === nowYear && frac > 0.03 && spent < it.amount && spent / it.amount > frac + 0.1;
            return (
              <section key={it.id} className={card}>
                <div className="flex items-start gap-3">
                  <Badge emoji={it.emoji} color="#a5b4fc" size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{it.name}</p>
                    <p className="text-xs text-neutral-500">{label}</p>
                  </div>
                  <button
                    onClick={() => setForm({ item: it })}
                    aria-label="수정"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
                  >
                    <Pencil size={17} />
                  </button>
                </div>
                <p className="mt-3 text-xl font-extrabold tabular-nums">
                  {won(spent)}
                  <span className="ml-2 text-sm font-medium text-neutral-400">/ {won(it.amount)}</span>
                </p>
                <div className="mt-2">
                  <ProgressBar value={spent} max={it.amount} />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
                  <span className={spent > it.amount ? "font-semibold text-red-500" : "text-neutral-500"}>
                    {spent <= it.amount ? `${won(it.amount - spent)} 남았어요` : `${won(spent - it.amount)} 초과했어요`}
                  </span>
                  <span className="font-semibold tabular-nums">{pct}%</span>
                </div>
                {fast && (
                  <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    올해가 {Math.round(frac * 100)}% 지났는데 예산은 {pct}%를 썼어요. 연간 페이스보다 빨라요.
                  </p>
                )}
              </section>
            );
          })}
        </>
      )}

      {form && (
        <AnnualForm
          key={form.item?.id ?? "new"}
          item={form.item}
          year={year}
          cats={cats}
          tagList={calc?.tags ?? []}
          onClose={() => setForm(null)}
          onSaved={reload}
        />
      )}
    </div>
  );
}