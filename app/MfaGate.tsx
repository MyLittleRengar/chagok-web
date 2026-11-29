"use client";
import { useEffect, useState } from "react";
import { Logo, card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";

export function MfaGate({ onSignOut }: { onSignOut: () => void }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (error) return setErr(error.message);
      setFactorId(data.totp[0]?.id ?? null);
    });
  }, []);

  const submit = async () => {
    if (!factorId || code.length !== 6) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) {
      setBusy(false);
      setCode("");
      return setErr("코드가 맞지 않아요. 인증 앱에 표시된 최신 6자리를 입력해 주세요");
    }
    window.location.reload(); // 인증이 끝난 세션으로 데이터를 새로 불러옴
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f6f7fb] p-5 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <Logo size={64} />
          <h1 className="text-2xl font-extrabold tracking-tight">2단계 인증</h1>
          <p className="text-center text-sm text-neutral-500">인증 앱에 표시된 6자리 코드를 입력해 주세요</p>
        </div>
        <div className={`${card} space-y-3`}>
          <input
            className={`${inputCls} text-center font-mono text-xl tracking-[0.4em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <button
            onClick={submit}
            disabled={busy || code.length !== 6 || !factorId}
            className={`${primaryBtn} w-full`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "확인 중..." : "확인"}
          </button>
          {err && <p className="text-sm text-red-500">{err}</p>}
          <button onClick={onSignOut} className="h-10 w-full text-sm text-neutral-500 underline">
            로그아웃
          </button>
        </div>
      </div>
    </div>
  );
}