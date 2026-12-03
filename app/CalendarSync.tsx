"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Copy } from "lucide-react";
import { card, gradient, primaryBtn } from "./ui";
import { supabase } from "./lib";

const randomToken = () => {
    const a = new Uint8Array(32);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
};

export function CalendarSync() {
    const [token, setToken] = useState<string | null | undefined>(undefined);
    const [origin, setOrigin] = useState("");
    const [showAmt, setShowAmt] = useState(true);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    useEffect(() => {
        setOrigin(window.location.origin);
    }, []);

    const load = useCallback(async () => {
        const { data, error } = await supabase.from("ics_tokens").select("token").maybeSingle();
        if (error) {
            setToken(null);
            return setMsg({ ok: false, text: error.message });
        }
        setToken((data?.token as string | undefined) ?? null);
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const create = async () => {
        if (token && !window.confirm("주소를 새로 만들면 지금 쓰는 주소는 더 이상 열리지 않아요. 계속할까요?")) return;
        setBusy(true);
        setMsg(null);
        const { error } = await supabase.from("ics_tokens").upsert({ token: randomToken() }, { onConflict: "user_id" });
        setBusy(false);
        if (error) return setMsg({ ok: false, text: error.message });
        load();
    };

    const disable = async () => {
        if (!token || !window.confirm("캘린더 연동을 끌까요? 지금 주소는 더 이상 열리지 않아요.")) return;
        setBusy(true);
        const { error } = await supabase.from("ics_tokens").delete().eq("token", token);
        setBusy(false);
        if (error) return setMsg({ ok: false, text: error.message });
        setToken(null);
    };

    const url = token ? `${origin}/api/ics/${token}.ics${showAmt ? "" : "?a=0"}` : "";

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            setMsg({ ok: true, text: "주소를 복사했어요" });
        } catch {
            setMsg({ ok: false, text: "복사하지 못했어요. 주소를 길게 눌러 직접 복사해 주세요" });
        }
    };

    return (
        <section className={card}>
            <h2 className="flex items-center gap-2 font-bold">
                <CalendarDays size={18} className="text-indigo-500" /> 캘린더 연동
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
                반복 지출, 할부·대출 납부일, 카드 결제일을 구글 캘린더 같은 앱에서 구독해요.
            </p>

            {token === undefined ? (
                <p className="py-6 text-center text-sm text-neutral-500">확인 중...</p>
            ) : token === null ? (
                <button
                    onClick={create}
                    disabled={busy}
                    className={`${primaryBtn} mt-3 w-full`}
                    style={{ backgroundImage: gradient }}
                >
                    {busy ? "만드는 중..." : "캘린더 주소 만들기"}
                </button>
            ) : (
                <div className="mt-3 space-y-3">
                    <button onClick={() => setShowAmt((v) => !v)} className="flex items-center gap-2 text-sm">
                        <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border-2 text-xs ${showAmt ? "border-indigo-600 bg-indigo-600 text-white" : "border-neutral-300 dark:border-neutral-600"
                                }`}
                        >
                            {showAmt && "✓"}
                        </span>
                        일정 제목에 금액 표시
                    </button>
                    <div className="flex gap-2">
                        <input
                            readOnly
                            value={url}
                            onFocus={(e) => e.currentTarget.select()}
                            className="h-11 min-w-0 flex-1 rounded-xl bg-neutral-100 px-3 text-xs outline-none dark:bg-neutral-800"
                        />
                        <button
                            onClick={copy}
                            aria-label="주소 복사"
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white"
                        >
                            <Copy size={17} />
                        </button>
                    </div>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-600 dark:text-neutral-300">
                        <li>PC에서 구글 캘린더를 열어요.</li>
                        <li>왼쪽 &lsquo;다른 캘린더&rsquo; 옆 + → &lsquo;URL로 추가&rsquo;를 선택해요.</li>
                        <li>위 주소를 붙여 넣고 &lsquo;캘린더 추가&rsquo;를 눌러요.</li>
                    </ol>
                    <p className="text-xs text-neutral-500">
                        주소를 아는 사람은 일정을 볼 수 있어요. 새 일정은 구글 캘린더가 수 시간 단위로 가져와요.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={create}
                            disabled={busy}
                            className="h-10 rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
                        >
                            주소 다시 만들기
                        </button>
                        <button
                            onClick={disable}
                            disabled={busy}
                            className="h-10 rounded-xl bg-red-50 text-sm font-medium text-red-500 active:bg-red-100 dark:bg-red-500/15"
                        >
                            연동 끄기
                        </button>
                    </div>
                </div>
            )}
            {msg && (
                <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
            )}
        </section>
    );
}