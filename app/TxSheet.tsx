"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Sheet, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, Tx, learnRule, parseTags, supabase, toLocalInput, uuid } from "./lib";

export function TxSheet({
  tx,
  cats,
  onClose,
  onSaved,
  onDelete,
}: {
  tx: Tx | null;
  cats: Cat[];
  onClose: () => void;
  onSaved: () => void;
  onDelete: (t: Tx) => void;
}) {
  const [type, setType] = useState<"expense" | "income">(tx?.type ?? "expense");
  const [amount, setAmount] = useState(tx ? String(tx.amount) : "");
  const [merchant, setMerchant] = useState(tx?.merchant ?? "");
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? "");
  const [when, setWhen] = useState(() => toLocalInput(tx ? new Date(tx.occurred_at) : new Date()));
  const [memo, setMemo] = useState(tx?.memo ?? "");
  const [tagInput, setTagInput] = useState(() => (tx?.tags ?? []).map((t) => `#${t}`).join(" "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return setError("금액을 입력해 주세요");
    if (!merchant.trim()) return setError("가맹점 또는 내용을 입력해 주세요");
    const occurred = new Date(when);
    if (isNaN(occurred.getTime())) return setError("날짜를 확인해 주세요");

    setBusy(true);
    setError("");
    const catId = type === "expense" && categoryId ? categoryId : null;
    const row = {
      amount: amt,
      type,
      merchant: merchant.trim(),
      category_id: catId,
      occurred_at: occurred.toISOString(),
      memo: memo.trim(),
      tags: parseTags(tagInput),
    };

    let message: string | null = null;
    if (tx) {
      const res = await supabase.from("transactions").update(row).eq("id", tx.id);
      message = res.error?.message ?? null;
    } else {
      const id = uuid();
      const res = await supabase
        .from("transactions")
        .insert({ id, ...row, source: "manual", dedupe_hash: `manual-${id}` });
      message = res.error?.message ?? null;
    }
    if (message) {
      setError(message);
      setBusy(false);
      return;
    }
    if (catId && catId !== tx?.category_id) await learnRule(row.merchant, catId);
    onSaved();
    onClose();
  };

  return (
    <Sheet title={tx ? "내역 수정" : "내역 추가"} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
          {(["expense", "income"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setType(v)}
              className={`h-10 rounded-xl text-sm font-semibold transition ${
                type === v ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
              }`}
            >
              {v === "expense" ? "지출" : "수입"}
            </button>
          ))}
        </div>

        <input
          className={`${inputCls} text-2xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="금액"
          value={amount ? Number(amount).toLocaleString("ko-KR") : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
        />
        <input
          className={inputCls}
          placeholder="가맹점 / 내용"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
        />
        {type === "expense" && (
          <select
            className={`${inputCls} [&>option]:text-black`}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">카테고리 (미분류)</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <input
          className={inputCls}
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
        />
        <input
          className={inputCls}
          placeholder="태그 (예: #여행 #출장)"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
        />
        <input
          className={inputCls}
          placeholder="메모 (선택)"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex gap-2 pt-1">
          {tx && (
            <button
              onClick={() => {
                onDelete(tx);
                onClose();
              }}
              disabled={busy}
              aria-label="삭제"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-500 active:bg-red-100 disabled:opacity-50 dark:bg-red-500/15"
            >
              <Trash2 size={20} />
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