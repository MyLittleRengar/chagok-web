"use client";
import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Chip, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, fetchAll, supabase, won } from "./lib";
import { useStartDay } from "./period";
import { dayStart, diffDays } from "./range";
import { CKind, Challenge, Ex, Res, evaluate, periodsFor, summarize } from "./challenges";

const EMOJIS = ["🔥", "🧘", "☕", "🍽️", "🎯", "🛒", "🚇", "💪", "🌱", "💎"];

const TEMPLATES: {
    label: string;
    emoji: string;
    kind: CKind;
    period: "week" | "month";
    metric: "count" | "amount";
    target: string;
    cat?: string;
}[] = [
        { label: "무지출 월 8일", emoji: "🧘", kind: "nospend", period: "month", metric: "count", target: "8" },
        { label: "무지출 주 2일", emoji: "🧘", kind: "nospend", period: "week", metric: "count", target: "2" },
        { label: "카페 주 3회 이하", emoji: "☕", kind: "cat_cap", period: "week", metric: "count", target: "3", cat: "카페" },
        { label: "식비 월 30만원", emoji: "🍽️", kind: "cat_cap", period: "month", metric: "amount", target: "300000", cat: "식비" },
        { label: "하루 3만원 이하", emoji: "🎯", kind: "daily_cap", period: "month", metric: "amount", target: "30000" },
    ];

const KIND_LABEL: Record<CKind, string> = {
    nospend: "무지출 데이",
    cat_cap: "카테고리 상한",
    daily_cap: "하루 한도",
};

const fmt = (ch: Challenge, v: number) =>
    ch.kind === "nospend" ? `${v}일` : ch.kind === "cat_cap" && ch.metric === "count" ? `${v}회` : won(v);

function Bar({ ratio, color }: { ratio: number; color: string }) {
    return (
        <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, background: color }} />
        </div>
    );
}

function statusOf(ch: Challenge, cur: Res): { text: string; color: string; ratio: number } {
    const GREEN = "#22c55e";
    const AMBER = "#f59e0b";
    const RED = "#ef4444";
    const t = Math.max(1, ch.target);
    if (ch.kind === "nospend") {
        const today = dayStart(new Date());
        const remainDays = Math.max(0, diffDays(today, cur.end) - 1); // 오늘 이후 남은 날
        const need = ch.target - cur.value;
        return {
            ratio: cur.value / t,
            color: cur.ok ? GREEN : "#6366f1",
            text: cur.ok
                ? "목표를 달성했어요 🎉"
                : need > remainDays
                    ? "이번 기간은 달성하기 어려워요"
                    : `${need}일 더 아끼면 달성해요 · 남은 ${remainDays}일`,
        };
    }
    if (ch.kind === "cat_cap") {
        const r = cur.value / t;
        return {
            ratio: r,
            color: r > 1 ? RED : r >= 0.8 ? AMBER : GREEN,
            text: cur.ok
                ? `${fmt(ch, ch.target - cur.value)} 남았어요`
                : `${fmt(ch, cur.value - ch.target)} 초과했어요`,
        };
    }
    const r = cur.value / t;
    return {
        ratio: r,
        color: r > 1 ? RED : r >= 0.8 ? AMBER : GREEN,
        text: cur.ok ? "오늘까지 하루 한도를 지키고 있어요" : `한도를 넘은 날이 있어요 (하루 최대 ${won(cur.value)})`,
    };
}

function ChallengeForm({
    ch,
    cats,
    preset,
    onClose,
    onSaved,
}: {
    ch: Challenge | null;
    cats: Cat[];
    preset: (typeof TEMPLATES)[number] | null;
    onClose: () => void;
    onSaved: () => void;
}) {
    const catByName = (n?: string) => (n ? (cats.find((c) => c.name === n)?.id ?? "") : "");
    const [kind, setKind] = useState<CKind>(ch?.kind ?? preset?.kind ?? "nospend");
    const [period, setPeriod] = useState<"week" | "month">(ch?.period ?? preset?.period ?? "month");
    const [metric, setMetric] = useState<"count" | "amount">(
        ch ? (ch.kind === "cat_cap" && ch.metric === "amount" ? "amount" : "count") : (preset?.metric ?? "count")
    );
    const [catId, setCatId] = useState(ch?.category_id ?? catByName(preset?.cat));
    const [target, setTarget] = useState(ch ? String(ch.target) : (preset?.target ?? ""));
    const [name, setName] = useState(ch?.name ?? preset?.label ?? "");
    const [emoji, setEmoji] = useState(ch?.emoji ?? preset?.emoji ?? "🔥");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");

    const isAmount = kind === "daily_cap" || (kind === "cat_cap" && metric === "amount");
    const unit = kind === "nospend" ? "일" : isAmount ? "원" : "회";

    const save = async () => {
        const tg = Number(target || 0);
        const max = period === "week" ? 7 : 31;
        if (target === "") return setErr("목표 숫자를 입력해 주세요");
        if (kind === "nospend" && (tg < 1 || tg > max)) return setErr(`무지출 일수는 1~${max}일로 입력해 주세요`);
        if (kind === "daily_cap" && tg < 1) return setErr("하루 한도 금액을 입력해 주세요");
        const auto =
            kind === "nospend"
                ? `무지출 ${period === "week" ? "주" : "월"} ${tg}일`
                : kind === "daily_cap"
                    ? `하루 ${tg.toLocaleString("ko-KR")}원 이하`
                    : `${catId ? (cats.find((c) => c.id === catId)?.name ?? "") : "전체 지출"} ${period === "week" ? "주" : "월"} ${tg.toLocaleString("ko-KR")}${unit} 이하`;
        setBusy(true);
        setErr("");
        const row = {
            name: (name.trim() || auto).slice(0, 40),
            emoji,
            kind,
            period,
            metric: kind === "nospend" ? "days" : kind === "daily_cap" ? "amount" : metric,
            target: tg,
            category_id: kind === "cat_cap" && catId ? catId : null,
        };
        const res = ch
            ? await supabase.from("challenges").update(row).eq("id", ch.id)
            : await supabase.from("challenges").insert(row);
        if (res.error) {
            setBusy(false);
            return setErr(res.error.message);
        }
        onSaved();
        onClose();
    };

    const remove = async () => {
        if (!ch || !window.confirm(`'${ch.name}' 챌린지를 삭제할까요? 기록과 배지도 함께 사라져요.`)) return;
        const { error } = await supabase.from("challenges").delete().eq("id", ch.id);
        if (error) return setErr(error.message);
        onSaved();
        onClose();
    };

    return (
        <Sheet title={ch ? "챌린지 수정" : "새 챌린지"} onClose={onClose}>
            <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(KIND_LABEL) as CKind[]).map((k) => (
                        <button
                            key={k}
                            onClick={() => setKind(k)}
                            className={`h-12 rounded-2xl text-xs font-semibold transition ${kind === k ? "bg-indigo-600 text-white" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                                }`}
                        >
                            {KIND_LABEL[k]}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
                    {(["week", "month"] as const).map((p) => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`h-10 rounded-xl text-sm font-semibold transition ${period === p ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                                }`}
                        >
                            {p === "week" ? "매주" : "매월"}
                        </button>
                    ))}
                </div>

                {kind === "cat_cap" && (
                    <>
                        <select className={inputCls} value={catId} onChange={(e) => setCatId(e.target.value)}>
                            <option value="">전체 지출</option>
                            {cats.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
                            {(["count", "amount"] as const).map((m) => (
                                <button
                                    key={m}
                                    onClick={() => setMetric(m)}
                                    className={`h-10 rounded-xl text-sm font-semibold transition ${metric === m ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                                        }`}
                                >
                                    {m === "count" ? "횟수 기준" : "금액 기준"}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                <div>
                    <p className="mb-1 px-1 text-xs text-neutral-500">
                        {kind === "nospend"
                            ? "지출이 없는 날을 며칠 만들까요?"
                            : kind === "daily_cap"
                                ? "하루 지출을 얼마 이하로 지킬까요?"
                                : "한 기간에 최대 얼마까지 쓸까요?"}
                    </p>
                    <div className="relative">
                        <input
                            className={`${inputCls} pr-10 text-xl font-bold tabular-nums`}
                            inputMode="numeric"
                            value={target ? Number(target).toLocaleString("ko-KR") : ""}
                            onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        />
                        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                            {unit}
                        </span>
                    </div>
                </div>

                <input className={inputCls} placeholder="이름 (비워두면 자동)" value={name} onChange={(e) => setName(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                    {EMOJIS.map((e) => (
                        <button
                            key={e}
                            onClick={() => setEmoji(e)}
                            className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${emoji === e ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-500/20" : "bg-neutral-100 dark:bg-neutral-800"
                                }`}
                        >
                            {e}
                        </button>
                    ))}
                </div>

                {err && <p className="text-sm text-red-500">{err}</p>}
                <div className="flex gap-2 pt-1">
                    {ch && (
                        <button
                            onClick={remove}
                            className="h-12 shrink-0 rounded-2xl bg-red-50 px-4 text-sm font-semibold text-red-500 active:bg-red-100 dark:bg-red-500/15"
                        >
                            삭제
                        </button>
                    )}
                    <button onClick={save} disabled={busy} className={`${primaryBtn} flex-1`} style={{ backgroundImage: gradient }}>
                        {busy ? "저장 중..." : "저장"}
                    </button>
                </div>
            </div>
        </Sheet>
    );
}

export function ChallengeView({ cats }: { cats: Cat[] }) {
    const s = useStartDay();
    const [data, setData] = useState<{ list: Challenge[]; ex: Ex[]; error: boolean } | null>(null);
    const [form, setForm] = useState<{ ch: Challenge | null; preset: (typeof TEMPLATES)[number] | null } | null>(null);
    const [tick, setTick] = useState(0);

    useEffect(() => {
        let alive = true;
        (async () => {
            const since = new Date(Date.now() - 400 * 86_400_000);
            const [a, b] = await Promise.all([
                supabase
                    .from("challenges")
                    .select("id, name, emoji, kind, period, metric, target, category_id, created_at")
                    .order("created_at", { ascending: true }),
                fetchAll<Ex>((f, t) =>
                    supabase
                        .from("transactions")
                        .select("amount, category_id, occurred_at")
                        .eq("type", "expense")
                        .is("deleted_at", null)
                        .gte("occurred_at", since.toISOString())
                        .order("occurred_at", { ascending: false })
                        .order("id")
                        .range(f, t)
                ),
            ]);
            if (!alive) return;
            setData({
                list: a.error ? [] : (a.data ?? []).map((r) => ({ ...(r as Challenge), target: Number(r.target) })),
                ex: b.error ? [] : b.data,
                error: !!(a.error || b.error),
            });
        })();
        return () => {
            alive = false;
        };
    }, [tick]);

    const items = useMemo(() => {
        if (!data) return [];
        return data.list.map((ch) => {
            const res = evaluate(ch, data.ex, periodsFor(ch.period, s, 12));
            return { ch, cur: res[res.length - 1], sum: summarize(ch, res) };
        });
    }, [data, s]);

    return (
        <div className="fade-in space-y-4">
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-neutral-500">목표를 정하고 연속 성공 기록과 배지를 모아요.</p>
                <button
                    onClick={() => setForm({ ch: null, preset: null })}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
                    style={{ backgroundImage: gradient }}
                >
                    <Plus size={16} /> 챌린지 추가
                </button>
            </div>

            {data === null ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
            ) : data.error ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
                    불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
                </div>
            ) : items.length === 0 ? (
                <section className={card}>
                    <p className="text-center text-3xl">🔥</p>
                    <p className="mt-2 text-center text-sm text-neutral-500">아직 챌린지가 없어요. 하나 골라 시작해 보세요.</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {TEMPLATES.map((t) => (
                            <Chip key={t.label} active={false} onClick={() => setForm({ ch: null, preset: t })}>
                                {t.emoji} {t.label}
                            </Chip>
                        ))}
                    </div>
                </section>
            ) : (
                items.map(({ ch, cur, sum }) => {
                    const st = statusOf(ch, cur);
                    const dots = sum.past.slice(-8);
                    return (
                        <section key={ch.id} className={card}>
                            <div className="flex items-start gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-2xl dark:bg-neutral-800">
                                    {ch.emoji}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-bold">{ch.name}</p>
                                    <p className="text-xs text-neutral-500">
                                        {ch.period === "week" ? "이번 주" : "이번 기간"} · {cur.label}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setForm({ ch, preset: null })}
                                    aria-label="수정"
                                    className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
                                >
                                    <Pencil size={17} />
                                </button>
                            </div>

                            <p className="mt-3 text-2xl font-extrabold tabular-nums">
                                {fmt(ch, cur.value)}
                                <span className="ml-2 text-sm font-medium text-neutral-400">
                                    / {ch.kind === "daily_cap" ? `하루 ${won(ch.target)}` : fmt(ch, ch.target)}
                                </span>
                            </p>
                            <div className="mt-2">
                                <Bar ratio={st.ratio} color={st.color} />
                            </div>
                            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{st.text}</p>

                            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                                <div className="flex items-center gap-1" aria-label="최근 기록">
                                    {dots.length === 0 ? (
                                        <span className="text-xs text-neutral-400">끝난 기간이 생기면 기록이 쌓여요</span>
                                    ) : (
                                        dots.map((d) => (
                                            <span
                                                key={d.start.getTime()}
                                                title={`${d.label} · ${d.ok ? "성공" : "실패"}`}
                                                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${d.ok ? "bg-emerald-500" : "bg-red-400"
                                                    }`}
                                            >
                                                {d.ok ? "✓" : "✗"}
                                            </span>
                                        ))
                                    )}
                                </div>
                                {sum.streak > 0 && (
                                    <span className="text-sm font-semibold text-orange-600 dark:text-orange-400">🔥 {sum.streak}연속</span>
                                )}
                            </div>

                            {sum.badges.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {sum.badges.map((b) => (
                                        <span
                                            key={b.label}
                                            className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                                        >
                                            {b.emoji} {b.label}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </section>
                    );
                })
            )}

            {form && (
                <ChallengeForm
                    key={form.ch?.id ?? form.preset?.label ?? "new"}
                    ch={form.ch}
                    cats={cats}
                    preset={form.preset}
                    onClose={() => setForm(null)}
                    onSaved={() => setTick((n) => n + 1)}
                />
            )}
        </div>
    );
}