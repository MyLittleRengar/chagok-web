"use client";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { card, inputCls } from "./ui";
import { supabase } from "./lib";

const CONFIRM_WORD = "삭제";

export function AccountSection({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    if (word !== CONFIRM_WORD) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("delete_my_account");
    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    onDeleted();
  };

  return (
    <section className={`${card} ring-red-200 dark:ring-red-500/30`}>
      <h2 className="flex items-center gap-2 font-bold text-red-600 dark:text-red-400">
        <TriangleAlert size={18} /> 계정 삭제
      </h2>
      <p className="mt-2 text-sm text-neutral-500">
        내 모든 내역, 카테고리, 규칙, 예산이 영구적으로 삭제돼요. 복구할 수 없어요.
        외부 가입을 막아 두었기 때문에, 같은 이메일로 다시 쓰려면 Supabase 대시보드에서 계정을 새로
        만들어야 해요. 삭제 전에 설정의 <b>CSV 내보내기</b>로 백업해 두는 걸 권장해요.
      </p>

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="mt-4 h-11 w-full rounded-2xl border border-red-200 font-semibold text-red-600 active:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:active:bg-red-500/10"
        >
          계정 삭제하기
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm">
            계속하려면 아래에 <b>{CONFIRM_WORD}</b>를 입력하세요.
          </p>
          <input
            className={inputCls}
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder={CONFIRM_WORD}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={() => {
                setOpen(false);
                setWord("");
              }}
              className="h-11 flex-1 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
            >
              취소
            </button>
            <button
              onClick={run}
              disabled={word !== CONFIRM_WORD || busy}
              className="h-11 flex-1 rounded-2xl bg-red-600 font-semibold text-white active:bg-red-700 disabled:opacity-40"
            >
              {busy ? "삭제 중..." : "영구 삭제"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}