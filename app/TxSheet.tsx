"use client";
import { useEffect, useState } from "react";
import { Star, Trash2, X } from "lucide-react";
import { Sheet, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, Tx, catsFor, learnRule, parseTags, supabase, toLocalInput, uuid, won } from "./lib";
import { useDetail } from "./detail";
import { useMeta } from "./meta";
import { SplitPanel } from "./SplitPanel";

type TxType = "expense" | "income" | "transfer";
type Fav = {
  id: string;
  merchant: string;
  amount: number;
  type: "expense" | "income";
  category_id: string | null;
};

const TYPE_LABEL: Record<TxType, string> = { expense: "지출", income: "수입", transfer: "이체" };

export function TxSheet({
  tx,
  cats,
  onClose,
  onSaved,
  onDelete,
  confirmClosed,
}: {
  tx: Tx | null;
  cats: Cat[];
  onClose: () => void;
  onSaved: () => void;
  onDelete: (t: Tx) => void;
  confirmClosed?: (isos: string[]) => boolean;
}) {
  const openDetail = useDetail();
  const [type, setType] = useState<TxType>(tx?.type ?? "expense");
  const [amount, setAmount] = useState(tx ? String(tx.amount) : "");
  const [merchant, setMerchant] = useState(tx?.merchant ?? "");
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? "");
  const [when, setWhen] = useState(() => toLocalInput(tx ? new Date(tx.occurred_at) : new Date()));
  const [memo, setMemo] = useState(tx?.memo ?? "");
  const [tagInput, setTagInput] = useState(() => (tx?.tags ?? []).map((t) => `#${t}`).join(" "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [favs, setFavs] = useState<Fav[]>([]);
  const { methods, members } = useMeta();
  const [methodId, setMethodId] = useState(tx?.payment_method_id ?? "");
  const [memberId, setMemberId] = useState(tx?.member_id ?? "");
  const [hasSplit, setHasSplit] = useState(false);

  const options = catsFor(cats, type);

  const loadFavs = async () => {
    const { data, error: err } = await supabase
      .from("favorites")
      .select("id, merchant, amount, type, category_id")
      .order("created_at", { ascending: true });
    if (!err) setFavs((data ?? []).map((f) => ({ ...(f as Fav), amount: Number(f.amount) })));
  };

  useEffect(() => {
    if (!tx) loadFavs();
  }, [tx]);

  const applyFav = (f: Fav) => {
    setType(f.type);
    setAmount(String(f.amount));
    setMerchant(f.merchant);
    setCategoryId(f.category_id ?? "");
    setWhen(toLocalInput(new Date()));
    setError("");
    setNote("");
  };

  const removeFav = async (id: string) => {
    const { error: err } = await supabase.from("favorites").delete().eq("id", id);
    if (err) return setError(err.message);
    setFavs((prev) => prev.filter((f) => f.id !== id));
  };

  const saveFav = async () => {
    const amt = Number(amount);
    if (type === "transfer") {
      setNote("");
      return setError("이체는 즐겨찾기로 저장할 수 없어요");
    }
    if (!amt || amt <= 0 || !merchant.trim()) {
      setNote("");
      return setError("금액과 내용을 먼저 입력해 주세요");
    }
    const { error: err } = await supabase.from("favorites").insert({
      merchant: merchant.trim(),
      amount: amt,
      type,
      category_id: categoryId || null,
    });
    if (err) {
      setNote("");
      return setError(err.code === "23505" ? "이미 즐겨찾기에 있어요" : err.message);
    }
    setError("");
    setNote("즐겨찾기에 저장했어요. 다음부터 내역 추가 창 맨 위에 나타나요");
    if (!tx) loadFavs();
  };

  const save = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return setError("금액을 입력해 주세요");
    if (!merchant.trim()) return setError("가맹점 또는 내용을 입력해 주세요");
    const occurred = new Date(when);
    if (isNaN(occurred.getTime())) return setError("날짜를 확인해 주세요");
    if (confirmClosed && !confirmClosed([occurred.toISOString(), ...(tx ? [tx.occurred_at] : [])])) return;

    setBusy(true);
    setError("");
    const catId = type !== "transfer" && categoryId ? categoryId : null;
    const row = {
      amount: amt,
      type,
      merchant: merchant.trim(),
      category_id: catId,
      occurred_at: occurred.toISOString(),
      memo: memo.trim(),
      tags: parseTags(tagInput),
      payment_method_id: type === "expense" && methodId ? methodId : null,
      member_id: type !== "transfer" && memberId ? memberId : null,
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
    if (catId && catId !== tx?.category_id && type !== "transfer") {
      await learnRule(row.merchant, catId, type);
    }
    onSaved();
    onClose();
  };

  return (
    <Sheet title={tx ? "내역 수정" : "내역 추가"} onClose={onClose}>
      <div className="space-y-3">
        {!tx && favs.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1 text-xs font-semibold text-neutral-500">
              <Star size={13} className="fill-amber-400 text-amber-400" /> 자주 쓰는 지출
            </p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {favs.map((f) => (
                <div
                  key={f.id}
                  className="flex shrink-0 items-center rounded-full bg-amber-50 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20"
                >
                  <button onClick={() => applyFav(f)} className="py-2 pl-3 pr-1.5 font-medium">
                    {f.merchant} <span className="tabular-nums opacity-70">{won(f.amount)}</span>
                  </button>
                  <button
                    onClick={() => removeFav(f.id)}
                    aria-label={`${f.merchant} 즐겨찾기 삭제`}
                    className="flex h-8 w-8 items-center justify-center rounded-full opacity-60 active:opacity-100"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
          {(["expense", "income", "transfer"] as const).map((v) => (
            <button
              key={v}
              onClick={() => {
                setType(v);
                setCategoryId("");
              }}
              className={`h-10 rounded-xl text-sm font-semibold transition ${type === v ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                }`}
            >
              {TYPE_LABEL[v]}
            </button>
          ))}
        </div>
        {type === "transfer" && (
          <p className="rounded-xl bg-neutral-100 px-3 py-2 text-xs text-neutral-500 dark:bg-neutral-800">
            내 계좌끼리 옮긴 돈이나 카드값 납부처럼, 지출·수입으로 세지 않을 내역이에요.
          </p>
        )}

        <input
          className={`${inputCls} text-2xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="금액"
          disabled={hasSplit}
          value={amount ? Number(amount).toLocaleString("ko-KR") : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
        />
        {hasSplit && <p className="text-xs text-neutral-500">정산이 연결된 내역은 금액을 바꿀 수 없어요. 정산을 취소한 뒤 고쳐 주세요.</p>}
        <input
          className={inputCls}
          placeholder="가맹점 / 내용"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
        />
        {type !== "transfer" && (
          <select
            className={inputCls}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">카테고리 (미분류)</option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {type === "expense" && methods.length > 0 && (
          <select className={inputCls} value={methodId} onChange={(e) => setMethodId(e.target.value)}>
            <option value="">결제수단 (미지정)</option>
            {methods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
        {type !== "transfer" && members.length > 0 && (
          <select className={inputCls} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">멤버 (미지정)</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.name}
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

        {tx && tx.type === "expense" && (
          <SplitPanel
            tx={tx}
            onHas={setHasSplit}
            onChanged={() => {
              onSaved();
              onClose();
            }}
          />
        )}
        {type !== "transfer" && (
          <button
            onClick={saveFav}
            className="flex items-center gap-1.5 text-sm font-medium text-amber-600 dark:text-amber-400"
          >
            <Star size={15} /> 즐겨찾기로 저장
          </button>

        )}

        {tx && tx.type !== "transfer" && tx.merchant !== "확인 필요" && (
          <button
            onClick={() => {
              onClose();
              openDetail({ kind: "merchant", name: tx.merchant });
            }}
            className="block text-sm font-medium text-indigo-600 dark:text-indigo-300"
          >
            이 가맹점 상세 보기
          </button>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}
        {note && <p className="text-sm text-emerald-600 dark:text-emerald-400">{note}</p>}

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