"use client";
import { useCallback, useEffect, useState } from "react";
import { Bell, Mail } from "lucide-react";
import { card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";
import { currentSubscription, disablePush, enablePush, pushSupported } from "./push";

type Settings = {
    report_enabled: boolean;
    report_email: string;
    last_report_period: string | null;
    push_payment: boolean;
    push_budget: boolean;
};
type Msg = { ok: boolean; text: string } | null;
type PushState = "checking" | "unsupported" | "denied" | "off" | "on";
type FnResult = { ok?: boolean; error?: string; sent?: number; removed?: number };

const DEF: Settings = {
    report_enabled: false,
    report_email: "",
    last_report_period: null,
    push_payment: true,
    push_budget: true,
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Toggle({ on, onClick, disabled }: { on: boolean; onClick: () => void; disabled?: boolean }) {
    return (
        <button
            role="switch"
            aria-checked={on}
            onClick={onClick}
            disabled={disabled}
            className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-indigo-600" : "bg-neutral-300 dark:bg-neutral-700"
                }`}
        >
            <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"
                    }`}
            />
        </button>
    );
}

function Note({ msg }: { msg: Msg }) {
    if (!msg) return null;
    return (
        <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
    );
}

export function NotifySection() {
    const [st, setSt] = useState<Settings | null>(null);
    const [email, setEmail] = useState("");
    const [pushState, setPushState] = useState<PushState>("checking");
    const [busy, setBusy] = useState("");
    const [mailMsg, setMailMsg] = useState<Msg>(null);
    const [pushMsg, setPushMsg] = useState<Msg>(null);

    const load = useCallback(async () => {
        const [a, b] = await Promise.all([
            supabase
                .from("notify_settings")
                .select("report_enabled, report_email, last_report_period, push_payment, push_budget")
                .maybeSingle(),
            supabase.auth.getUser(),
        ]);
        const d = a.data;
        const s: Settings = {
            report_enabled: d?.report_enabled ?? DEF.report_enabled,
            report_email: d?.report_email ?? "",
            last_report_period: d?.last_report_period ?? null,
            push_payment: d?.push_payment ?? DEF.push_payment,
            push_budget: d?.push_budget ?? DEF.push_budget,
        };
        setSt(s);
        setEmail(s.report_email || b.data.user?.email || "");
    }, []);

    const refreshPush = useCallback(async () => {
        if (!pushSupported()) return setPushState("unsupported");
        if (Notification.permission === "denied") return setPushState("denied");
        try {
            setPushState((await currentSubscription()) ? "on" : "off");
        } catch {
            setPushState("off");
        }
    }, []);

    useEffect(() => {
        load();
        refreshPush();
    }, [load, refreshPush]);

    // 성공하면 null, 실패하면 오류 문구
    const save = async (patch: Partial<Settings>): Promise<string | null> => {
        if (!st) return "설정을 불러오는 중이에요";
        const next = { ...st, ...patch };
        const row: Record<string, unknown> = {
            report_enabled: next.report_enabled,
            report_email: next.report_email.trim() || null,
            push_payment: next.push_payment,
            push_budget: next.push_budget,
            updated_at: new Date().toISOString(),
        };
        if (patch.report_enabled === true && !st.report_enabled) row.last_report_period = null;
        const { error } = await supabase.from("notify_settings").upsert(row, { onConflict: "user_id" });
        if (error) return error.message;
        setSt(next);
        return null;
    };

    const toggleReport = async () => {
        if (!st) return;
        setMailMsg(null);
        const turnOn = !st.report_enabled;
        if (turnOn && !EMAIL.test(email.trim())) return setMailMsg({ ok: false, text: "받을 메일 주소를 올바르게 입력해 주세요" });
        setBusy("report");
        const err = await save({ report_enabled: turnOn, report_email: email.trim() });
        setBusy("");
        if (err) return setMailMsg({ ok: false, text: err });
        setMailMsg({
            ok: true,
            text: turnOn ? "켰어요. 다음 기간이 시작하는 날 오전 9시부터 지난 기간 리포트를 보내 드려요" : "껐어요",
        });
    };

    const saveEmail = async () => {
        if (!EMAIL.test(email.trim())) return setMailMsg({ ok: false, text: "받을 메일 주소를 올바르게 입력해 주세요" });
        setBusy("email");
        const err = await save({ report_email: email.trim() });
        setBusy("");
        setMailMsg(err ? { ok: false, text: err } : { ok: true, text: "메일 주소를 저장했어요" });
    };

    const testMail = async () => {
        if (!EMAIL.test(email.trim())) return setMailMsg({ ok: false, text: "받을 메일 주소를 올바르게 입력해 주세요" });
        setBusy("mail");
        setMailMsg(null);
        const { data, error } = await supabase.functions.invoke("monthly-report", {
            body: { test: true, email: email.trim() },
        });
        setBusy("");
        const r = (data ?? {}) as FnResult;
        if (error) return setMailMsg({ ok: false, text: "서버 함수를 부르지 못했어요. 함수가 배포됐는지 확인해 주세요" });
        setMailMsg(r.ok ? { ok: true, text: "테스트 메일을 보냈어요. 받은편지함을 확인해 보세요" } : { ok: false, text: r.error ?? "보내지 못했어요" });
    };

    const togglePush = async () => {
        setBusy("push");
        setPushMsg(null);
        const err = pushState === "on" ? await disablePush() : await enablePush();
        await refreshPush();
        setBusy("");
        if (err) setPushMsg({ ok: false, text: err });
    };

    const testPush = async () => {
        setBusy("test");
        setPushMsg(null);
        const { data, error } = await supabase.functions.invoke("send-push", { body: { kind: "test" } });
        setBusy("");
        const r = (data ?? {}) as FnResult;
        if (error) return setPushMsg({ ok: false, text: "서버 함수를 부르지 못했어요. 함수가 배포됐는지 확인해 주세요" });
        setPushMsg(r.ok ? { ok: true, text: "테스트 알림을 보냈어요" } : { ok: false, text: r.error ?? "보내지 못했어요" });
    };

    const setPrefs = async (patch: Partial<Settings>) => {
        const err = await save(patch);
        if (err) setPushMsg({ ok: false, text: err });
    };

    return (
        <>
            <section className={card}>
                <h2 className="flex items-center gap-2 font-bold">
                    <Mail size={18} className="text-indigo-500" /> 이메일 월간 리포트
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                    기간이 끝나면 지난 기간의 지출 요약을 메일로 받아요. 새 기간이 시작하는 날(월 시작일) 오전 9시에 와요.
                </p>
                {st === null ? (
                    <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
                ) : (
                    <>
                        <div className="mt-3 flex items-center justify-between gap-3">
                            <span className="font-medium">월간 리포트 받기</span>
                            <Toggle on={st.report_enabled} onClick={toggleReport} disabled={busy === "report"} />
                        </div>
                        <div className="mt-3 flex gap-2">
                            <input
                                className={`${inputCls} min-w-0 flex-1`}
                                type="email"
                                inputMode="email"
                                placeholder="받을 메일 주소"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                            <button
                                onClick={saveEmail}
                                disabled={busy === "email"}
                                className="h-12 shrink-0 rounded-2xl bg-neutral-100 px-4 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
                            >
                                저장
                            </button>
                        </div>
                        <button
                            onClick={testMail}
                            disabled={busy === "mail"}
                            className={`${primaryBtn} mt-3 w-full`}
                            style={{ backgroundImage: gradient }}
                        >
                            {busy === "mail" ? "보내는 중..." : "테스트 메일 보내기"}
                        </button>
                        <p className="mt-2 text-xs text-neutral-500">
                            지금은 Resend 테스트 주소로 보내서, Resend에 가입한 메일 주소로만 받을 수 있어요.
                            {st.last_report_period ? ` 마지막으로 보낸 기간: ${st.last_report_period}` : ""}
                        </p>
                        <Note msg={mailMsg} />
                    </>
                )}
            </section>

            <section className={card}>
                <h2 className="flex items-center gap-2 font-bold">
                    <Bell size={18} className="text-indigo-500" /> 웹 푸시 알림
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                    이 브라우저(또는 홈 화면에 추가한 앱)로 새 결제와 예산 알림을 받아요. 기기마다 따로 켜야 해요.
                </p>
                {pushState === "checking" ? (
                    <p className="py-6 text-center text-sm text-neutral-500">확인 중...</p>
                ) : pushState === "unsupported" ? (
                    <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
                        이 브라우저에서는 웹 푸시를 쓸 수 없어요. 아이폰은 사파리에서 &lsquo;홈 화면에 추가&rsquo;한 앱에서만 켤 수 있어요
                        (iOS 16.4 이상).
                    </p>
                ) : pushState === "denied" ? (
                    <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                        브라우저에서 알림이 차단돼 있어요. 주소창 왼쪽의 사이트 설정에서 알림을 허용한 뒤 다시 시도해 주세요.
                    </p>
                ) : (
                    <>
                        <div className="mt-3 flex items-center justify-between gap-3">
                            <span className="font-medium">이 기기에서 알림 받기</span>
                            <Toggle on={pushState === "on"} onClick={togglePush} disabled={busy === "push"} />
                        </div>
                        {pushState === "on" && st && (
                            <div className="mt-3 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-sm font-medium">새 결제·입금</p>
                                        <p className="text-xs text-neutral-500">앱에서 결제가 기록되면 알려요</p>
                                    </div>
                                    <Toggle on={st.push_payment} onClick={() => setPrefs({ push_payment: !st.push_payment })} />
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-sm font-medium">예산 알림</p>
                                        <p className="text-xs text-neutral-500">월 전체 예산의 80%, 100%에 도달하면 알려요</p>
                                    </div>
                                    <Toggle on={st.push_budget} onClick={() => setPrefs({ push_budget: !st.push_budget })} />
                                </div>
                                <button
                                    onClick={testPush}
                                    disabled={busy === "test"}
                                    className="h-11 w-full rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
                                >
                                    {busy === "test" ? "보내는 중..." : "테스트 알림 보내기"}
                                </button>
                            </div>
                        )}
                    </>
                )}
                <Note msg={pushMsg} />
            </section>
        </>
    );
}