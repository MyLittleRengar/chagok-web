"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, List, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { Chip, card, inputCls } from "./ui";
import { TxRow } from "./TxRow";
import { CalendarView } from "./CalendarView";
import { Cat, TX_COLUMNS, Tx, TxFilter, YM, groupTxs, supabase, won } from "./lib";
import { dateOfIndex, dayIndex, useStartDay } from "./period";
import { applyAlias } from "./lib";
import { useAliases } from "./alias";
import { SavedSearches, SearchState } from "./SavedSearches";

type Sort = "date" | "amountDesc" | "amountAsc" | "merchant";
const SORTS: { id: Sort; label: string }[] = [
  { id: "date", label: "최신순" },
  { id: "amountDesc", label: "금액 큰 순" },
  { id: "amountAsc", label: "금액 작은 순" },
  { id: "merchant", label: "가맹점순" },
];

type Props = {
  ym: YM;
  txs: Tx[];
  cats: Cat[];
  catMap: Map<string, Cat>;
  filter: TxFilter;
  setFilter: (f: TxFilter) => void;
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void | Promise<void>;
  onBulkCategory: (ids: string[], categoryId: string | null) => Promise<void>;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onBulkType: (ids: string[], type: "expense" | "transfer") => Promise<void>;
  calendar?: boolean;
};

const numInput = (v: string) => (v ? Number(v).toLocaleString("ko-KR") : "");

export function TxView({
  ym,
  txs,
  cats,
  catMap,
  filter,
  setFilter,
  onOpen,
  onCat,
  onBulkCategory,
  onBulkDelete,
  onBulkType,
  calendar = true,
}: Props) {
  const s = useStartDay();
  const aliases = useAliases();
  // 필터에 맞는 카테고리만 보여줌 (수입 필터는 수입 카테고리, 지출·미분류는 지출 카테고리)
  const incomeCats = useMemo(() => cats.filter((c) => c.kind === "income"), [cats]);
  const expenseCats = useMemo(() => cats.filter((c) => c.kind !== "income"), [cats]);

  // 필터를 바꾸면 선택해 둔 카테고리 조건을 초기화
  const skipCatReset = useRef(false);
  useEffect(() => {
    if (skipCatReset.current) {
      skipCatReset.current = false;
      return;
    }
    setCatFilter("");
  }, [filter]);
  const [mode, setMode] = useState<"list" | "calendar">("list");
  const [scope, setScope] = useState<"month" | "all">("month");
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [showAdv, setShowAdv] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minAmt, setMinAmt] = useState("");
  const [maxAmt, setMaxAmt] = useState("");
  const [sort, setSort] = useState<Sort>("date");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [day, setDay] = useState<number | null>(null);
  const [remote, setRemote] = useState<Tx[] | null>(null);
  const [remoteErr, setRemoteErr] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!calendar) setMode("list");
  }, [calendar]);

  // 서버 검색 문법을 깨는 문자는 제거
  const kwSafe = q.trim().replace(/^#/, "").replace(/[,()%*\\"'{}]/g, " ").trim();

  // 전체 기간: 서버에서 조건에 맞는 내역을 찾아옴
  useEffect(() => {
    if (scope !== "all") return;
    let alive = true;
    const timer = setTimeout(async () => {
      let qb = supabase.from("transactions").select(TX_COLUMNS).is("deleted_at", null);
      if (filter === "expense") qb = qb.eq("type", "expense");
      if (filter === "income") qb = qb.eq("type", "income");
      if (filter === "uncat") qb = qb.eq("type", "expense").is("category_id", null);
      if (filter === "transfer") qb = qb.eq("type", "transfer");
      if (catFilter) qb = qb.eq("category_id", catFilter);
      if (tagFilter) qb = qb.contains("tags", [tagFilter]);
      if (from) qb = qb.gte("occurred_at", new Date(`${from}T00:00:00`).toISOString());
      if (to) {
        const d = new Date(`${to}T00:00:00`);
        d.setDate(d.getDate() + 1);
        qb = qb.lt("occurred_at", d.toISOString());
      }
      if (minAmt) qb = qb.gte("amount", Number(minAmt));
      if (maxAmt) qb = qb.lte("amount", Number(maxAmt));
      if (kwSafe) {
        qb = qb.or(
          `merchant.ilike.%${kwSafe}%,memo.ilike.%${kwSafe}%,tags.cs.{${kwSafe.replace(/\s+/g, "")}}`
        );
      }
      const { data, error } = await qb.order("occurred_at", { ascending: false }).limit(500);
      if (!alive) return;
      if (error) {
        setRemoteErr("검색하지 못했어요. 온라인 상태에서 다시 시도해 주세요.");
        setRemote([]);
        return;
      }
      setRemoteErr("");
      setRemote((data ?? []) as unknown as Tx[]);
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [scope, filter, catFilter, tagFilter, from, to, minAmt, maxAmt, kwSafe, txs, tick]);

  const src = scope === "all" ? (remote ?? []) : txs;

  const allTags = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of src) for (const g of t.tags ?? []) m.set(g, (m.get(g) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [src]);

  const list = useMemo(() => {
    const kw = q.trim().replace(/^#/, "").toLowerCase();
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toMs = to ? new Date(`${to}T00:00:00`).getTime() + 86_400_000 : null;
    const minV = minAmt ? Number(minAmt) : null;
    const maxV = maxAmt ? Number(maxAmt) : null;
    return src.filter((t) => {
      if (filter === "expense" && t.type !== "expense") return false;
      if (filter === "income" && t.type !== "income") return false;
      if (filter === "uncat" && (t.type !== "expense" || t.category_id)) return false;
      if (filter === "transfer" && t.type !== "transfer") return false;
      if (catFilter && t.category_id !== catFilter) return false;
      if (tagFilter && !(t.tags ?? []).includes(tagFilter)) return false;
      const ms = new Date(t.occurred_at).getTime();
      if (fromMs !== null && ms < fromMs) return false;
      if (toMs !== null && ms >= toMs) return false;
      if (minV !== null && t.amount < minV) return false;
      if (maxV !== null && t.amount > maxV) return false;
      if (
        kw &&
        !t.merchant.toLowerCase().includes(kw) &&
        !applyAlias(t.merchant, aliases).toLowerCase().includes(kw) &&
        !(t.memo ?? "").toLowerCase().includes(kw) &&
        !(t.tags ?? []).some((g) => g.toLowerCase().includes(kw))
      )
        return false;
      return true;
    });
  }, [src, filter, catFilter, tagFilter, q, from, to, minAmt, maxAmt, aliases]);

  const sorted = useMemo(() => {
    const a = [...list];
    if (sort === "amountDesc") a.sort((x, y) => y.amount - x.amount);
    else if (sort === "amountAsc") a.sort((x, y) => x.amount - y.amount);
    else if (sort === "merchant") a.sort((x, y) => x.merchant.localeCompare(y.merchant, "ko"));
    return a;
  }, [list, sort]);

  const groups = useMemo(() => (sort === "date" ? groupTxs(sorted) : null), [sorted, sort]);
  const sumExp = list.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const sumInc = list.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const uncat = txs.filter((t) => t.type === "expense" && !t.category_id).length;
  const dayTxs =
    day !== null ? txs.filter((t) => dayIndex(new Date(t.occurred_at), ym, s) === day) : [];
  const advCount =
    [from, to, minAmt, maxAmt].filter(Boolean).length + (sort !== "date" ? 1 : 0);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const exitSelect = () => {
    setSelectMode(false);
    setSelected(new Set());
  };
  const allSelected = list.length > 0 && list.every((t) => selected.has(t.id));

  const applySaved = (s: SearchState) => {
    skipCatReset.current = s.filter !== filter;
    setQ(s.q);
    setFilter(s.filter as TxFilter);
    setCatFilter(s.cat);
    setTagFilter(s.tag);
    setFrom(s.from);
    setTo(s.to);
    setMinAmt(s.min);
    setMaxAmt(s.max);
    setSort(s.sort as Sort);
    setScope(s.scope);
  };

  const doCategory = async (v: string) => {
    if (!v) return;
    // 카테고리는 지출에만 의미가 있어서 지출 건만 바꿈
    const ids = list.filter((t) => selected.has(t.id) && t.type === "expense").map((t) => t.id);
    if (ids.length === 0) return;
    await onBulkCategory(ids, v === "none" ? null : v);
    setTick((n) => n + 1);
    exitSelect();
  };
  const doDelete = async () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    await onBulkDelete(ids);
    setTick((n) => n + 1);
    exitSelect();
  };
  const doType = async (v: "expense" | "transfer") => {
    const ids = [...selected];
    if (ids.length === 0) return;
    await onBulkType(ids, v);
    setTick((n) => n + 1);
    exitSelect();
  };
  const catChange = async (t: Tx, v: string) => {
    await onCat(t, v);
    setTick((n) => n + 1);
  };

  const resetAdv = () => {
    setFrom("");
    setTo("");
    setMinAmt("");
    setMaxAmt("");
    setSort("date");
  };

  const rowProps = (t: Tx) => ({
    tx: t,
    cat: t.category_id ? catMap.get(t.category_id) : undefined,
    cats,
    onOpen,
    onCat: catChange,
  });

  const renderRows = (items: Tx[]) =>
    items.map((t) => (
      <TxRow
        key={t.id}
        {...rowProps(t)}
        selectMode={selectMode}
        selected={selected.has(t.id)}
        onToggle={toggle}
      />
    ));

  return (
    <div className="fade-in space-y-4">
      <div className="flex gap-2">
        {mode === "list" ? (
          <div className="relative flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              id="tx-search"
              className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-base outline-none ring-1 ring-black/5 focus:ring-indigo-500 dark:bg-neutral-900 dark:ring-white/10"
              placeholder="가맹점, 메모, #태그 검색"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        ) : (
          <div className="flex-1" />
        )}
        {mode === "list" && (
          <button
            onClick={() => setShowAdv((v) => !v)}
            aria-label="필터와 정렬"
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 transition ${showAdv || advCount > 0
              ? "bg-indigo-600 text-white ring-indigo-600"
              : "bg-white text-neutral-500 ring-black/5 dark:bg-neutral-900 dark:ring-white/10"
              }`}
          >
            <SlidersHorizontal size={18} />
            {advCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                {advCount}
              </span>
            )}
          </button>
        )}
        <div className="flex shrink-0 rounded-2xl bg-white p-1 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          {(
            [
              { id: "list", icon: List, label: "목록" },
              { id: "calendar", icon: Calendar, label: "달력" },
            ] as const
          ).filter((o) => calendar || o.id === "list").map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              aria-label={label}
              onClick={() => {
                setMode(id);
                if (id === "calendar") setScope("month");
                exitSelect();
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${mode === id
                ? "bg-indigo-600 text-white"
                : "text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800"
                }`}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      </div>

      {mode === "list" ? (
        <>
          <SavedSearches
            current={{ q, filter, cat: catFilter, tag: tagFilter, from, to, min: minAmt, max: maxAmt, sort, scope }}
            onApply={applySaved}
          />
          {showAdv && (
            <section className={`${card} space-y-4`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1 px-1 text-xs text-neutral-500">시작일</p>
                  <input className={inputCls} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                <div>
                  <p className="mb-1 px-1 text-xs text-neutral-500">종료일</p>
                  <input className={inputCls} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                </div>
                <div>
                  <p className="mb-1 px-1 text-xs text-neutral-500">최소 금액</p>
                  <input
                    className={inputCls}
                    inputMode="numeric"
                    placeholder="0"
                    value={numInput(minAmt)}
                    onChange={(e) => setMinAmt(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
                <div>
                  <p className="mb-1 px-1 text-xs text-neutral-500">최대 금액</p>
                  <input
                    className={inputCls}
                    inputMode="numeric"
                    placeholder="제한 없음"
                    value={numInput(maxAmt)}
                    onChange={(e) => setMaxAmt(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </div>
              <div>
                <p className="mb-2 px-1 text-xs text-neutral-500">정렬</p>
                <div className="flex flex-wrap gap-2">
                  {SORTS.map((o) => (
                    <Chip key={o.id} active={sort === o.id} onClick={() => setSort(o.id)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
              {scope === "month" && (from || to) && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  날짜 범위가 이번 기간을 벗어나면 결과가 비어 있어요. 오른쪽 위 `전체 기간`으로 바꿔 보세요.
                </p>
              )}
              <button
                onClick={resetAdv}
                className="h-10 w-full rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
              >
                필터·정렬 초기화
              </button>
            </section>
          )}

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <Chip active={scope === "month"} onClick={() => setScope("month")}>이번 기간</Chip>
            <Chip active={scope === "all"} onClick={() => setScope("all")}>전체 기간</Chip>
            <span className="mx-1 w-px shrink-0 bg-neutral-300 dark:bg-neutral-700" />
            <Chip active={filter === "all"} onClick={() => setFilter("all")}>전체</Chip>
            <Chip active={filter === "expense"} onClick={() => setFilter("expense")}>지출</Chip>
            <Chip active={filter === "income"} onClick={() => setFilter("income")}>수입</Chip>
            <Chip active={filter === "transfer"} onClick={() => setFilter("transfer")}>이체</Chip>
            <Chip active={filter === "uncat"} onClick={() => setFilter("uncat")}>
              미분류{uncat > 0 ? ` ${uncat}` : ""}
            </Chip>
            {filter !== "transfer" && (
              <select
                className="h-9 shrink-0 rounded-full bg-white px-3 text-base ring-1 ring-black/5 sm:text-sm dark:bg-neutral-900 dark:ring-white/10"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="">모든 카테고리</option>
                {filter === "income" ? (
                  incomeCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                ) : filter === "all" ? (
                  <>
                    <optgroup label="지출">
                      {expenseCats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="수입">
                      {incomeCats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  </>
                ) : (
                  expenseCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            )}
            {allTags.length > 0 && (
              <select
                className="h-9 shrink-0 rounded-full bg-white px-3 text-base ring-1 ring-black/5 sm:text-sm dark:bg-neutral-900 dark:ring-white/10"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
              >
                <option value="">모든 태그</option>
                {allTags.map((g) => (
                  <option key={g} value={g}>
                    #{g}
                  </option>
                ))}
              </select>
            )}
          </div>

          <section className={card}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-bold">{list.length}건</span>
              <span className="min-w-0 flex-1 truncate text-right text-neutral-500 tabular-nums">
                지출 {won(sumExp)}
                {sumInc > 0 && ` · 수입 ${won(sumInc)}`}
              </span>
              {selectMode && (
                <button
                  onClick={() =>
                    setSelected(allSelected ? new Set() : new Set(list.map((t) => t.id)))
                  }
                  className="shrink-0 text-indigo-600 dark:text-indigo-300"
                >
                  {allSelected ? "선택 해제" : "전체 선택"}
                </button>
              )}
              <button
                onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
                className="h-8 shrink-0 rounded-full bg-neutral-100 px-3 font-medium active:bg-neutral-200 dark:bg-neutral-800"
              >
                {selectMode ? "완료" : "선택"}
              </button>
            </div>

            {scope === "all" && (
              <p className="mt-1 text-xs text-neutral-500">
                전체 기간에서 찾은 결과예요{remote && remote.length >= 500 ? " (최대 500건)" : ""}
              </p>
            )}
            {remoteErr && <p className="mt-2 text-sm text-red-500">{remoteErr}</p>}

            {scope === "all" && remote === null ? (
              <p className="py-14 text-center text-sm text-neutral-500">찾는 중...</p>
            ) : list.length === 0 ? (
              <div className="py-14 text-center text-neutral-500">
                <p className="text-3xl">🔍</p>
                <p className="mt-2 text-sm">조건에 맞는 내역이 없어요</p>
              </div>
            ) : groups ? (
              groups.map((g) => (
                <div key={g.key} className="mt-4">
                  <div className="flex items-center justify-between py-1 text-xs font-semibold text-neutral-500">
                    <span>
                      {scope === "all" ? `${g.items[0] ? new Date(g.items[0].occurred_at).getFullYear() : ""}년 ` : ""}
                      {g.label}
                    </span>
                    {g.spend > 0 && <span className="tabular-nums">-{won(g.spend)}</span>}
                  </div>
                  <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {renderRows(g.items)}
                  </ul>
                </div>
              ))
            ) : (
              <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {renderRows(sorted)}
              </ul>
            )}
          </section>
        </>
      ) : (
        <>
          <CalendarView ym={ym} txs={txs} selected={day} onSelect={setDay} />
          {day !== null && (
            <section className={card}>
              <h2 className="font-bold">
                {dateOfIndex(ym, s, day).toLocaleDateString("ko-KR", {
                  month: "long",
                  day: "numeric",
                  weekday: "short",
                })}
              </h2>
              {dayTxs.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-500">이 날은 내역이 없어요</p>
              ) : (
                <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
                  {dayTxs.map((t) => (
                    <TxRow key={t.id} {...rowProps(t)} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      {selectMode && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 lg:bottom-6 lg:pl-(--sbw,16rem)">
          <div className="fade-in flex w-full max-w-lg items-center gap-2 rounded-2xl bg-neutral-900 p-2 text-white shadow-2xl dark:bg-neutral-100 dark:text-neutral-900">
            <span className="shrink-0 pl-2 text-sm font-semibold">{selected.size}개</span>
            <select
              value=""
              onChange={(e) => doCategory(e.target.value)}
              disabled={selected.size === 0}
              className="h-10 min-w-0 flex-1 rounded-xl bg-white/10 px-2 text-base disabled:opacity-40 sm:text-sm dark:bg-black/5"
            >
              <option value="">카테고리 변경</option>
              <option value="none">미분류로</option>
              {expenseCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => doType("transfer")}
              disabled={selected.size === 0}
              className="h-10 shrink-0 rounded-xl px-2.5 text-sm font-medium active:bg-white/10 disabled:opacity-40"
            >
              이체로
            </button>
            <button
              onClick={() => doType("expense")}
              disabled={selected.size === 0}
              className="h-10 shrink-0 rounded-xl px-2.5 text-sm active:bg-white/10 disabled:opacity-40"
            >
              해제
            </button>
            <button
              onClick={doDelete}
              disabled={selected.size === 0}
              aria-label="선택한 내역 삭제"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-300 active:bg-white/10 disabled:opacity-40 dark:text-red-600"
            >
              <Trash2 size={18} />
            </button>
            <button onClick={exitSelect} className="h-10 shrink-0 px-3 text-sm">
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  );
}