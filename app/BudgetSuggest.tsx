"use client";
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Sheet, gradient, primaryBtn } from "./ui";
import { Cat, YM, emojiOf, fetchAll, supabase, won } from "./lib";
import { periodEnd, periodOf, periodStart, shiftYM, useStartDay } from "./period";

type Row = { amount: number; category_id: string | null; occurred_at: string };
type Item = { key: string; name: string; emoji: string; now: number; suggest: number };

const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;

export function BudgetSuggest({
  cats,
  budgets,
  ym,
  onClose,
  onApplied,
}: {
  cats: Cat[];
  budgets: Record<string, number>;
  ym: YM;
  onClose: () => void;
  onApplied: () => void;
}) {
  const s = useStartDay();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const start = periodStart(shiftYM(ym, -3), s);
      const end = periodEnd(shiftYM(ym, -1), s);
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, category_id, occurred_at")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", start.toISOString())
          .lt("occurred_at", end.toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      if (res.error) {
        setErr("불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
        setRows([]);
        return;
      }
      setRows(res.data);
    })();
    return () => {
      alive = false;
    };
  }, [ym, s]);

  const items = useMemo<Item[]>(() => {
    if (!rows) return [];
    const periods = [-3, -2, -1].map((d) => shiftYM(ym, d));
    const used = new Set<number>();
    let total = 0;
    const byCat = new Map<string, number>();
    for (const r of rows) {
      const p = periodOf(new Date(r.occurred_at), s);
      const idx = periods.findIndex((x) => x.y === p.y && x.m === p.m);
      if (idx < 0) continue;
      used.add(idx);
      const a = Number(r.amount);
      total += a;
      if (r.category_id) byCat.set(r.category_id, (byCat.get(r.category_id) ?? 0) + a);
    }
    const n = used.size;
    if (n === 0) return [];
    const out: Item[] = [
      {
        key: "total",
        name: "월 전체",
        emoji: "💰",
        now: budgets["total"] ?? 0,
        suggest: ceilTo(total / n, 10000),
      },
    ];
    for (const c of cats) {
      const sum = byCat.get(c.id) ?? 0;
      if (sum <= 0) continue;
      const avg = sum / n;
      out.push({
        key: c.id,
        name: c.name,
        emoji: emojiOf(c.name),
        now: budgets[c.id] ?? 0,
        suggest: ceilTo(avg, avg >= 100000 ? 10000 : 5000),
      });
    }
    return out;
  }, [rows, cats, budgets, ym, s]);

  useEffect(() => {
    setPicked(new Set(items.filter((i) => i.suggest > 0).map((i) => i.key)));
  }, [items]);

  const toggle = (k: string) =>
    setPicked((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const apply = async () => {
    const payload = items.filter((i) => picked.has(i.key)).map((i) => ({ key: i.key, amount: i.suggest }));
    if (payload.length === 0) return;
    setBusy(true);
    const { error } = await supabase.from("budgets").upsert(payload, { onConflict: "user_id,key" });
    setBusy(false);
    if (error) return setErr(error.message);
    onApplied();
    onClose();
  };

  return (
    <Sheet title="예산 추천" onClose={onClose}>
      {rows === null ? (
        <p className="py-10 text-center text-sm text-neutral-500">계산 중...</p>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">
          {err || "최근 3개 기간의 지출이 없어서 추천할 수 없어요"}
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-neutral-500">
            최근 3개 기간의 평균 지출을 기준으로 올림한 금액이에요. 체크한 항목이 <b>매달 기본 예산</b>으로 저장돼요.
          </p>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {items.map((i) => (
              <li key={i.key}>
                <button onClick={() => toggle(i.key)} className="flex w-full items-center gap-3 py-3 text-left">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                      picked.has(i.key)
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-neutral-300 dark:border-neutral-600"
                    }`}
                  >
                    {picked.has(i.key) && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="text-lg">{i.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.name}</span>
                    <span className="block text-xs text-neutral-500">
                      {i.now > 0 ? `현재 ${won(i.now)}` : "현재 예산 없음"}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{won(i.suggest)}</span>
                </button>
              </li>
            ))}
          </ul>
          {err && <p className="text-sm text-red-500">{err}</p>}
          <button
            onClick={apply}
            disabled={busy || picked.size === 0}
            className={`${primaryBtn} w-full`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "적용 중..." : `${picked.size}개 항목 적용`}
          </button>
        </div>
      )}
    </Sheet>
  );
}