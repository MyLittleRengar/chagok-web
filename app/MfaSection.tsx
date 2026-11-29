"use client";
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";

type Enrolling = { factorId: string; qr: string; secret: string };
type Msg = { ok: boolean; text: string } | null;

export function MfaSection() {
  const [active, setActive] = useState<string | null | undefined>(undefined); // undefined: 확인 중
  const [enrolling, setEnrolling] = useState<Enrolling | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      setActive(null);
      setMsg({ ok: false, text: error.message });
      return;
    }
    setActive(data.totp[0]?.id ?? null); // totp 목록에는 연결을 마친 것만 들어 있음
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const start = async () => {
    setBusy(true);
    setMsg(null);
    // 이전에 끝내지 못한 연결 시도가 남아 있으면 정리
    const list = await supabase.auth.mfa.listFactors();
    for (const f of list.data?.all ?? []) {
      if (f.factor_type === "totp" && f.status === "unverified") {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `차곡-${Date.now()}`,
    });
    setBusy(false);
    if (error || !data) return setMsg({ ok: false, text: error?.message ?? "시작하지 못했어요" });
    setEnrolling({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    setCode("");
  };

  const verify = async () => {
    if (!enrolling || code.length !== 6) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrolling.factorId,
      code,
    });
    setBusy(false);
    if (error) {
      setCode("");
      return setMsg({ ok: false, text: "코드가 맞지 않아요. 인증 앱에 표시된 최신 6자리를 입력해 주세요" });
    }
    setEnrolling(null);
    setCode("");
    setMsg({ ok: true, text: "2단계 인증을 켰어요. 앱에서는 로그아웃 후 다시 로그인해 주세요." });
    refresh();
  };

  const cancel = async () => {
    if (enrolling) await supabase.auth.mfa.unenroll({ factorId: enrolling.factorId });
    setEnrolling(null);
    setCode("");
    setMsg(null);
  };

  const disable = async () => {
    if (!active) return;
    if (!window.confirm("2단계 인증을 끌까요? 로그인이 비밀번호만으로 가능해져요.")) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: active });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: "2단계 인증을 껐어요" });
    refresh();
  };

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-bold">
        <ShieldCheck size={18} className="text-indigo-500" /> 2단계 인증
      </h2>
      <p className="mt-1 text-sm text-neutral-500">
        로그인할 때 비밀번호 외에 인증 앱의 6자리 코드를 한 번 더 확인해요.
      </p>
      {msg && (
        <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
          {msg.text}
        </p>
      )}

      {enrolling ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm">
            ① 인증 앱(Google Authenticator 등)에서 QR코드를 스캔해요. <b>기기를 두 대 쓴다면 지금 둘 다 스캔</b>해 두면
            하나를 잃어도 로그인할 수 있어요.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrolling.qr} alt="인증 앱 QR코드" className="mx-auto h-44 w-44 rounded-2xl bg-white p-2" />
          <p className="break-all text-center text-xs text-neutral-500">
            스캔이 안 되면 이 키를 직접 입력하세요: <span className="font-mono font-semibold">{enrolling.secret}</span>
          </p>
          <p className="text-sm">② 앱에 표시된 6자리 코드를 입력해요.</p>
          <input
            className={`${inputCls} text-center font-mono text-xl tracking-[0.4em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
          <div className="flex gap-2">
            <button
              onClick={cancel}
              className="h-12 flex-1 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
            >
              취소
            </button>
            <button
              onClick={verify}
              disabled={busy || code.length !== 6}
              className={`${primaryBtn} flex-1`}
              style={{ backgroundImage: gradient }}
            >
              {busy ? "확인 중..." : "켜기"}
            </button>
          </div>
        </div>
      ) : active === undefined ? (
        <p className="mt-3 text-sm text-neutral-500">확인 중...</p>
      ) : active ? (
        <div className="mt-3 space-y-3">
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            사용 중이에요
          </p>
          <button
            onClick={disable}
            disabled={busy}
            className="h-11 w-full rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
          >
            2단계 인증 끄기
          </button>
        </div>
      ) : (
        <button
          onClick={start}
          disabled={busy}
          className={`${primaryBtn} mt-3 w-full`}
          style={{ backgroundImage: gradient }}
        >
          {busy ? "준비 중..." : "인증 앱 연결"}
        </button>
      )}
    </section>
  );
}