"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Badge, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, Tx, UNKNOWN, YM, emojiOf, fetchAll, pad, supabase, won } from "./lib";
import { useStartDay } from "./period";
import { daysUntil, dueInPeriod, isPaid } from "./schedule";

type Rec = {
  id: string;
  name: string;
  amount: number;
  type: "expense" | "income";
  category_id: string | null;
  day_of_month: number;
  active: boolean;
  start_month: string;
};
type Draft = {
  id?: string;
  name: string;
  amount: string;
  day: string;
  type: "expense" | "income";
  categoryId: string;
};
type Row = {
  merchant: string;
  amount: number;
  occurred_at: string;
  category_id: string | null;
};
type Cand = {
  name: string;
  amount: number;
  day: number;
  count: number;
  next: Date;
  categoryId: string | null;
};

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// 같은 가맹점에서 비슷한 금액이 한 달 간격으로 3번 이상 나가면 구독으로 봄
function detect(rows: Row[], existing: Set<string>, today: Date): Cand[] {
  const by = new Map<string, Row[]>();
  for (const r of rows) {
    const name = r.merchant.trim();
    if (!name || name === UNKNOWN) continue;
    const a = by.get(name);
    if (a) a.push(r);
    else by.set(name, [r]);
  }
  const out: Cand[] = [];
  for (const [name, list] of by) {
    if (list.length < 3 || existing.has(name.toLowerCase())) continue;
    const med = median(list.map((x) => x.amount));
    const close = list
      .filter((x) => Math.abs(x.amount - med) <= med * 0.15)
      .sort((a, b) => (a.occurred_at < b.occurred_at ? -1 : 1));
    if (close.length < 3) continue;
    const times = close.map((x) => new Date(x.occurred_at));
    if (new Set(times.map((d) => d.getFullYear() * 12 + d.getMonth())).size < 3) continue;
    const gaps: number[] = [];
    for (let i = 1; i < times.length; i++) {
      gaps.push((times[i].getTime() - times[i - 1].getTime()) / 86400000);
    }
    if (gaps.filter((g) => g >= 24 && g <= 38).length / gaps.length < 0.7) continue;
    const last = times[times.length - 1];
    if ((today.getTime() - last.getTime()) / 86400000 > 45) continue; // 최근에 끊긴 건 제외
    out.push({
      name,
      amount: Math.round(med),
      day: last.getDate(),
      count: close.length,
      next: new Date(last.getFullYear(), last.getMonth() + 1, last.getDate()),
      categoryId: close[close.length - 1].category_id,
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

function RecForm({
  draft,
  cats,
  onClose,
  onSaved,
}: {
  draft: Draft;
  cats: Cat[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState(draft.type);
  const [name, setName] = useState(draft.name);
  const [amount, setAmount] = useState(draft.amount);
  const [day, setDay] = useState(draft.day);
  const [categoryId, setCategoryId] = useState(draft.categoryId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const amt = Number(amount);
    const dd = Number(day);
    if (!name.trim()) return setError("이름을 입력해 주세요");
    if (!amt || amt <= 0) return setError("금액을 입력해 주세요");
    if (!dd || dd < 1 || dd > 31) return setError("날짜는 1~31 사이로 입력해 주세요");
    setBusy(true);
    setError("");

    const row = {
      name: name.trim(),
      amount: amt,
      type,
      category_id: type === "expense" && categoryId ? categoryId : null,
      day_of_month: dd,
    };

    let message: string | null = null;
    if (draft.id) {
      message = (await supabase.from("recurring").update(row).eq("id", draft.id)).error?.message ?? null;
    } else {
      // 이번 달 날짜가 아직 안 지났으면 이번 달부터, 이미 지났으면 다음 달부터 등록
      const now = new Date();
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const start =
        Math.min(dd, lastDay) >= now.getDate()
          ? new Date(now.getFullYear(), now.getMonth(), 1)
          : new Date(now.getFullYear(), now.getMonth() + 1, 1);
      message =
        (
          await supabase
            .from("recurring")
            .insert({ ...row, start_month: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-01` })
        ).error?.message ?? null;
    }
    if (message) {
      setError(message);
      setBusy(false);
      return;
    }
    await supabase.rpc("run_recurring");
    onSaved();
    onClose();
  };

  return (
    <Sheet title={draft.id ? "반복 지출 수정" : "반복 지출 추가"} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
          {(["expense", "income"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setType(v)}
              className={`h-10 rounded-xl text-sm font-semibold transition ${type === v ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                }`}
            >
              {v === "expense" ? "지출" : "수입"}
            </button>
          ))}
        </div>
        <input
          className={inputCls}
          placeholder="이름 (예: 월세, 넷플릭스)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={`${inputCls} text-2xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="금액"
          value={amount ? Number(amount).toLocaleString("ko-KR") : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
        />
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">
            매월 며칠에 등록할까요? (31로 하면 짧은 달은 말일에 등록돼요)
          </p>
          <input
            className={inputCls}
            inputMode="numeric"
            placeholder="1 ~ 31"
            value={day}
            onChange={(e) => setDay(e.target.value.replace(/\D/g, "").slice(0, 2))}
          />
        </div>
        {type === "expense" && (
          <select
            className={inputCls}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">카테고리 (미분류)</option>
            {cats.filter((c) => c.kind !== "income").map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          onClick={save}
          disabled={busy}
          className={`${primaryBtn} w-full`}
          style={{ backgroundImage: gradient }}
        >
          {busy ? "저장 중..." : "저장"}
        </button>
      </div>
    </Sheet>
  );
}

export function RecurringView({
  cats,
  catMap,
  ym,
  txs,
  onChanged,
}: {
  cats: Cat[];
  catMap: Map<string, Cat>;
  ym: YM;
  txs: Tx[];
  onChanged: () => void;
}) {
  const s = useStartDay();
  const [items, setItems] = useState<Rec[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("recurring")
      .select("id, name, amount, type, category_id, day_of_month, active, start_month")
      .order("created_at", { ascending: true });
    if (err) {
      setError("불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
      setItems([]);
      return;
    }
    setError("");
    setItems((data ?? []).map((r) => ({ ...(r as Rec), amount: Number(r.amount) })));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 구독 감지용: 최근 13개월 지출
  useEffect(() => {
    let alive = true;
    (async () => {
      const start = new Date();
      start.setMonth(start.getMonth() - 13);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("merchant, amount, occurred_at, category_id")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setRows(res.error ? [] : res.data);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const cands = useMemo(() => {
    if (!rows || !items) return [];
    return detect(rows, new Set(items.map((i) => i.name.trim().toLowerCase())), new Date());
  }, [rows, items]);

  const toggle = async (r: Rec) => {
    const { error: err } = await supabase.from("recurring").update({ active: !r.active }).eq("id", r.id);
    if (err) return setError(err.message);
    if (!r.active) {
      await supabase.rpc("run_recurring");
      onChanged();
    }
    load();
  };

  const remove = async (r: Rec) => {
    if (
      !confirm(
        `'${r.name}' 반복 설정을 삭제할까요?\n이미 등록된 내역은 그대로 남고, 앞으로 새로 등록되지 않아요.`
      )
    )
      return;
    const { error: err } = await supabase.from("recurring").delete().eq("id", r.id);
    if (err) return setError(err.message);
    load();
  };

  const payStatus = (r: Rec): { text: string; tone: "ok" | "wait" | "warn" } | null => {
    if (!r.active) return null;
    const due = dueInPeriod(ym, s, r.day_of_month);
    if (!due) return null;
    if (new Date(`${r.start_month}T00:00:00`) > due) return { text: "시작 전", tone: "wait" };
    if (isPaid(txs, r.name, r.type)) return { text: r.type === "income" ? "입금 확인" : "결제 확인", tone: "ok" };
    const d = daysUntil(due);
    if (d > 0) return { text: `${d}일 후 예정`, tone: "wait" };
    if (d === 0) return { text: "오늘 예정", tone: "wait" };
    return { text: "확인 필요", tone: "warn" };
  };
  const TONE = {
    ok: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    wait: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
    warn: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  } as const;

  const monthly = (items ?? [])
    .filter((i) => i.active && i.type === "expense")
    .reduce((s, i) => s + i.amount, 0);

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">
          월세·구독료처럼 매달 나가는 돈을 자동으로 등록해요. 앱을 열 때 등록돼요.
        </p>
        <button
          onClick={() => setDraft({ name: "", amount: "", day: "", type: "expense", categoryId: "" })}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
          style={{ backgroundImage: gradient }}
        >
          <Plus size={16} /> 추가
        </button>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {items && items.some((i) => i.active && i.type === "expense") && (
        <section className={`${card} flex items-center justify-between`}>
          <span className="text-sm text-neutral-500">매달 나가는 반복 지출</span>
          <span className="text-xl font-extrabold tabular-nums">{won(monthly)}</span>
        </section>
      )}

      <section className={card}>
        <h2 className="font-bold">반복 설정</h2>
        {items === null ? (
          <p className="py-8 text-center text-sm text-neutral-500">불러오는 중...</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">아직 등록한 반복 항목이 없어요</p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {items.map((r) => {
              const c = r.category_id ? catMap.get(r.category_id) : undefined;
              return (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <button
                    onClick={() =>
                      setDraft({
                        id: r.id,
                        name: r.name,
                        amount: String(r.amount),
                        day: String(r.day_of_month),
                        type: r.type,
                        categoryId: r.category_id ?? "",
                      })
                    }
                    className={`flex min-w-0 flex-1 items-center gap-3 text-left ${r.active ? "" : "opacity-40"}`}
                  >
                    <Badge
                      emoji={r.type === "income" ? "💰" : emojiOf(c?.name)}
                      color={c?.color ?? "#9ca3af"}
                      size={40}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.name}</p>
                      <p className="text-xs text-neutral-500">
                        매월 {r.day_of_month}일 · {r.type === "income" ? "+" : "-"}
                        {won(r.amount)}
                      </p>
                      {(() => {
                        const st = payStatus(r);
                        return st ? (
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[st.tone]}`}
                          >
                            {st.text} 
                          </span>
                        ) : null;
                      })()}
                    </div>
                  </button>
                  <button
                    onClick={() => toggle(r)}
                    aria-label={r.active ? "일시 중지" : "다시 켜기"}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${r.active ? "bg-indigo-600" : "bg-neutral-300 dark:bg-neutral-700"
                      }`}
                  >
                    <span
                      className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${r.active ? "left-[22px]" : "left-0.5"
                        }`}
                    />
                  </button>
                  <button
                    onClick={() => remove(r)}
                    aria-label="삭제"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="flex items-center gap-2 font-bold">
          <Sparkles size={18} className="text-indigo-500" /> 구독으로 보이는 결제
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          같은 곳에서 비슷한 금액이 한 달 간격으로 3번 이상 나간 결제를 찾아요.
        </p>
        {rows === null ? (
          <p className="py-8 text-center text-sm text-neutral-500">찾는 중...</p>
        ) : cands.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">
            아직 찾은 게 없어요. 3개월 이상 쌓이면 자동으로 찾아 줘요.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {cands.map((c) => (
              <li key={c.name} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.name}</p>
                  <p className="text-xs text-neutral-500">
                    매월 약 {won(c.amount)} · 최근 {c.count}회 · 다음 {c.next.getMonth() + 1}월{" "}
                    {c.next.getDate()}일쯤
                  </p>
                </div>
                <button
                  onClick={() =>
                    setDraft({
                      name: c.name,
                      amount: String(c.amount),
                      day: String(c.day),
                      type: "expense",
                      categoryId: c.categoryId ?? "",
                    })
                  }
                  className="h-9 shrink-0 rounded-full bg-indigo-50 px-3 text-sm font-semibold text-indigo-600 active:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
                >
                  반복으로 등록
                </button>
              </li>
            ))}
          </ul>
        )}
        {cands.length > 0 && (
          <p className="mt-3 text-xs text-neutral-500">
            월 합계 약 {won(cands.reduce((s, c) => s + c.amount, 0))}. 반복으로 등록하면 이후 달부터 자동으로
            쌓이고, 지금까지의 내역은 그대로 유지돼요.
          </p>
        )}
      </section>

      {draft && (
        <RecForm
          key={draft.id ?? `new-${draft.name}`}
          draft={draft}
          cats={cats}
          onClose={() => setDraft(null)}
          onSaved={() => {
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}