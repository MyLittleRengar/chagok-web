"use client";
import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Badge, card } from "./ui";
import { Cat, emojiOf, supabase, won } from "./lib";

const KEEP_DAYS = 30;

type TrashTx = {
  id: string;
  amount: number;
  type: "expense" | "income";
  merchant: string;
  category_id: string | null;
  occurred_at: string;
  deleted_at: string;
  left: number; // 자동 삭제까지 남은 일수
};

export function TrashSection({
  catMap,
  onRestored,
}: {
  catMap: Map<string, Cat>;
  onRestored: () => void;
}) {
  const [items, setItems] = useState<TrashTx[] | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const now = Date.now();
    const cutoff = new Date(now - KEEP_DAYS * 86400000).toISOString();
    // 30일이 지난 건은 완전히 삭제
    await supabase.from("transactions").delete().not("deleted_at", "is", null).lt("deleted_at", cutoff);

    const { data, error } = await supabase
      .from("transactions")
      .select("id, amount, type, merchant, category_id, occurred_at, deleted_at")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(200);
    if (error) {
      setMsg("휴지통을 불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
      setItems([]);
      return;
    }
    setMsg("");
    setItems(
      (data ?? []).map((r) => ({
        ...(r as Omit<TrashTx, "left">),
        left: Math.max(
          0,
          KEEP_DAYS - Math.floor((now - new Date(r.deleted_at as string).getTime()) / 86400000)
        ),
      }))
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (id: string) => {
    const { error } = await supabase.from("transactions").update({ deleted_at: null }).eq("id", id);
    if (error) return setMsg(error.message);
    await load();
    onRestored();
  };

  const removeForever = async (id: string) => {
    if (!confirm("완전히 삭제할까요? 되돌릴 수 없어요.")) return;
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) return setMsg(error.message);
    load();
  };

  const emptyAll = async () => {
    if (!confirm("휴지통을 모두 비울까요? 되돌릴 수 없어요.")) return;
    const { error } = await supabase.from("transactions").delete().not("deleted_at", "is", null);
    if (error) return setMsg(error.message);
    load();
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">휴지통</h2>
        {items && items.length > 0 && (
          <button onClick={emptyAll} className="text-sm text-red-500">
            모두 비우기
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-neutral-500">삭제한 내역은 {KEEP_DAYS}일 동안 보관돼요.</p>
      {msg && <p className="mt-3 text-sm text-red-500">{msg}</p>}

      {items === null ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">휴지통이 비어 있어요</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
          {items.map((t) => {
            const c = t.category_id ? catMap.get(t.category_id) : undefined;
            return (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <Badge
                  emoji={t.type === "income" ? "💰" : emojiOf(c?.name)}
                  color={c?.color ?? "#9ca3af"}
                  size={40}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.merchant}</p>
                  <p className="text-xs text-neutral-500">
                    {new Date(t.occurred_at).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} ·{" "}
                    {won(t.amount)} · {t.left}일 뒤 삭제
                  </p>
                </div>
                <button
                  onClick={() => restore(t.id)}
                  aria-label="복구"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-indigo-600 active:bg-indigo-50 dark:text-indigo-300 dark:active:bg-indigo-500/10"
                >
                  <RotateCcw size={18} />
                </button>
                <button
                  onClick={() => removeForever(t.id)}
                  aria-label="완전 삭제"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
                >
                  <Trash2 size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}