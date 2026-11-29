"use client";
import { useEffect, useMemo, useState } from "react";
import { Chip, card } from "./ui";
import { TxRow } from "./TxRow";
import { Cat, TX_COLUMNS, Tx, UNKNOWN, fetchAll, supabase, won } from "./lib";

type Kind = "uncat" | "unknown" | "dup" | "big";

const DESC: Record<Kind, string> = {
  uncat: "카테고리를 정하지 않은 지출이에요. 지정하면 같은 가맹점이 앞으로 자동 분류돼요.",
  unknown: "알림에서 가맹점을 읽지 못한 내역이에요. 눌러서 이름과 카테고리를 채워 주세요.",
  dup: "같은 날 같은 곳에서 같은 금액이 두 번 이상 기록됐어요. 중복이면 하나만 남기세요.",
  big: "최근 90일 중 평소보다 큰 지출이에요.",
};

export function CleanupView({
  cats,
  catMap,
  txs,
  onOpen,
  onCat,
  onDelete,
}: {
  cats: Cat[];
  catMap: Map<string, Cat>;
  txs: Tx[];
  onOpen: (t: Tx) => void;
  onCat: (t: Tx, value: string) => void | Promise<void>;
  onDelete: (ids: string[]) => Promise<void>;
}) {
  const [rows, setRows] = useState<Tx[] | null>(null);
  const [err, setErr] = useState("");
  const [kind, setKind] = useState<Kind>("uncat");
  const [tick, setTick] = useState(0);

  // 화면의 내역이 바뀌거나(수정·삭제) 직접 갱신할 때마다 다시 불러옴
  useEffect(() => {
    let alive = true;
    (async () => {
      const start = new Date();
      start.setFullYear(start.getFullYear() - 1);
      const res = await fetchAll<Tx>((f, t) =>
        supabase
          .from("transactions")
          .select(TX_COLUMNS)
          .is("deleted_at", null)
          .neq("type", "transfer")
          .gte("occurred_at", start.toISOString())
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
      setErr("");
      setRows(res.data);
    })();
    return () => {
      alive = false;
    };
  }, [txs, tick]);

  const d = useMemo(() => {
    const all = rows ?? [];
    const uncat = all.filter((t) => t.type === "expense" && !t.category_id && t.merchant !== UNKNOWN);
    const unknown = all.filter((t) => t.merchant === UNKNOWN);

    const map = new Map<string, Tx[]>();
    for (const t of all) {
      if (t.merchant === UNKNOWN) continue;
      const dt = new Date(t.occurred_at);
      const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}|${t.type}|${t.merchant
        .trim()
        .toLowerCase()}|${t.amount}`;
      const g = map.get(key);
      if (g) g.push(t);
      else map.set(key, [t]);
    }
    const dup = [...map.values()].filter((g) => g.length >= 2);

    const amts = all
      .filter((t) => t.type === "expense")
      .map((t) => t.amount)
      .sort((a, b) => a - b);
    let limit = Infinity;
    if (amts.length >= 15) {
      const p95 = amts[Math.min(amts.length - 1, Math.floor(amts.length * 0.95))];
      limit = Math.max(50_000, Math.round(p95 * 1.5));
    }
    const since = Date.now() - 90 * 86_400_000;
    const big = all
      .filter((t) => t.type === "expense" && t.amount >= limit && new Date(t.occurred_at).getTime() >= since)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 20);

    return { uncat, unknown, dup, big, limit };
  }, [rows]);

  const catChange = async (t: Tx, v: string) => {
    await onCat(t, v);
    setTick((n) => n + 1);
  };

  const keepOne = async (g: Tx[]) => {
    // 가장 먼저 기록된 한 건만 남기고 나머지는 삭제 (삭제는 실행 취소 가능)
    const ids = g.slice(0, -1).map((t) => t.id);
    await onDelete(ids);
    setTick((n) => n + 1);
  };

  const counts: Record<Kind, number> = {
    uncat: d.uncat.length,
    unknown: d.unknown.length,
    dup: d.dup.length,
    big: d.big.length,
  };
  const LABEL: Record<Kind, string> = { uncat: "미분류", unknown: "확인 필요", dup: "중복 의심", big: "큰 금액" };

  const rowOf = (t: Tx) => (
    <TxRow
      key={t.id}
      tx={t}
      cat={t.category_id ? catMap.get(t.category_id) : undefined}
      cats={cats}
      onOpen={onOpen}
      onCat={catChange}
    />
  );

  const dateText = (t: Tx) =>
    new Date(t.occurred_at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="fade-in space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(Object.keys(LABEL) as Kind[]).map((k) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
            {LABEL[k]}
            {counts[k] > 0 ? ` ${counts[k]}` : ""}
          </Chip>
        ))}
      </div>

      <section className={card}>
        <p className="text-sm text-neutral-500">
          {DESC[kind]}
          {kind === "big" && Number.isFinite(d.limit) && ` (기준 ${won(d.limit)} 이상)`}
        </p>
        {err && <p className="mt-2 text-sm text-red-500">{err}</p>}

        {rows === null ? (
          <p className="py-12 text-center text-sm text-neutral-500">불러오는 중...</p>
        ) : counts[kind] === 0 ? (
          <div className="py-12 text-center text-neutral-500">
            <p className="text-3xl">✨</p>
            <p className="mt-2 text-sm">정리할 항목이 없어요</p>
          </div>
        ) : kind === "dup" ? (
          <div className="mt-3 space-y-4">
            {d.dup.slice(0, 50).map((g) => (
              <div key={g.map((t) => t.id).join("-")} className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-500">
                    {dateText(g[0])} · {g.length}건
                  </p>
                  <button
                    onClick={() => keepOne(g)}
                    className="h-8 rounded-full bg-indigo-600 px-3 text-xs font-semibold text-white"
                  >
                    하나만 남기기
                  </button>
                </div>
                <ul className="divide-y divide-neutral-200 dark:divide-neutral-700">{g.map(rowOf)}</ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {(kind === "uncat" ? d.uncat : kind === "unknown" ? d.unknown : d.big).slice(0, 100).map(rowOf)}
          </ul>
        )}
      </section>
    </div>
  );
}