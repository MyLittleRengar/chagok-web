"use client";
import { useState } from "react";
import { card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";

export function PasswordSection({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = () => {
    setCur("");
    setNext("");
    setAgain("");
  };

  const save = async () => {
    if (!cur) return setMsg({ ok: false, text: "현재 비밀번호를 입력해 주세요" });
    if (next.length < 8) return setMsg({ ok: false, text: "새 비밀번호는 8자 이상으로 해 주세요" });
    if (next === cur) return setMsg({ ok: false, text: "현재와 다른 비밀번호를 입력해 주세요" });
    if (next !== again) return setMsg({ ok: false, text: "새 비밀번호가 서로 달라요" });

    setBusy(true);
    setMsg(null);
    const check = await supabase.auth.signInWithPassword({ email, password: cur });
    if (check.error) {
      setBusy(false);
      return setMsg({ ok: false, text: "현재 비밀번호가 맞지 않아요" });
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    reset();
    setOpen(false);
    setMsg({ ok: true, text: "비밀번호를 바꿨어요. 앱에서도 다음 로그인부터 새 비밀번호를 써 주세요." });
  };

  return (
    <section className={card}>
      <h2 className="font-bold">비밀번호 변경</h2>
      {msg && (
        <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
          {msg.text}
        </p>
      )}
      {!open ? (
        <button
          onClick={() => {
            setOpen(true);
            setMsg(null);
          }}
          className="mt-3 h-11 w-full rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
        >
          비밀번호 바꾸기
        </button>
      ) : (
        <div className="mt-3 space-y-3">
          <input
            className={inputCls}
            type="password"
            autoComplete="current-password"
            placeholder="현재 비밀번호"
            value={cur}
            onChange={(e) => setCur(e.target.value)}
          />
          <input
            className={inputCls}
            type="password"
            autoComplete="new-password"
            placeholder="새 비밀번호 (8자 이상)"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <input
            className={inputCls}
            type="password"
            autoComplete="new-password"
            placeholder="새 비밀번호 확인"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              onClick={() => {
                setOpen(false);
                reset();
                setMsg(null);
              }}
              className="h-12 flex-1 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
            >
              취소
            </button>
            <button
              onClick={save}
              disabled={busy}
              className={`${primaryBtn} flex-1`}
              style={{ backgroundImage: gradient }}
            >
              {busy ? "확인 중..." : "변경"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}