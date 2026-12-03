"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { CARD_PREFIXES, supabase } from "./lib";
import { PAY_KINDS, PayKind, PayMethod, payKind } from "./meta";

type Draft = {
    id?: string;
    name: string;
    kind: PayKind;
    payDay: string;
    start: string;
    offset: 1 | 2;
    prefix: string;
};

const PRESETS = CARD_PREFIXES.filter(([, label], i, a) => a.findIndex(([, l]) => l === label) === i);

function example(S: number, P: number, off: number) {
    const end = S === 1 ? "11월 30일" : `12월 ${S - 1}일`;
    const payMonth = ((10 + off) % 12) + 1;
    return `예) 11월 ${S}일 ~ ${end} 사용분 → ${payMonth}월 ${P}일 결제`;
}

function MethodForm({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
    const [name, setName] = useState(draft.name);
    const [kind, setKind] = useState<PayKind>(draft.kind);
    const [payDay, setPayDay] = useState(draft.payDay);
    const [start, setStart] = useState(draft.start);
    const [offset, setOffset] = useState<1 | 2>(draft.offset);
    const [prefix, setPrefix] = useState(draft.prefix);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const P = Number(payDay);
    const S = Number(start);
    const validDays = P >= 1 && P <= 31 && S >= 1 && S <= 31;

    const save = async () => {
        if (!name.trim()) return setError("이름을 입력해 주세요");
        if (kind === "credit" && !validDays) return setError("결제일과 이용 시작일은 1~31 사이로 입력해 주세요");
        setBusy(true);
        setError("");
        const row = {
            name: name.trim(),
            kind,
            pay_day: kind === "credit" ? P : null,
            cycle_start_day: kind === "credit" ? S : null,
            pay_offset: kind === "credit" ? offset : null,
            match_prefix: prefix.trim(),
        };
        const res = draft.id
            ? await supabase.from("payment_methods").update(row).eq("id", draft.id)
            : await supabase.from("payment_methods").insert(row);
        if (res.error) {
            setBusy(false);
            return setError(res.error.message);
        }
        onSaved();
        onClose();
    };

    const remove = async () => {
        if (!draft.id) return;
        if (!window.confirm(`'${draft.name}'을(를) 삭제할까요? 이 결제수단이 지정된 내역은 미지정이 돼요.`)) return;
        const { error: err } = await supabase.from("payment_methods").delete().eq("id", draft.id);
        if (err) return setError(err.message);
        onSaved();
        onClose();
    };

    return (
        <Sheet title={draft.id ? "결제수단 수정" : "결제수단 추가"} onClose={onClose}>
            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                    {PAY_KINDS.map((k) => (
                        <button
                            key={k.id}
                            onClick={() => setKind(k.id)}
                            className={`rounded-2xl px-3 py-2.5 text-left transition ${kind === k.id
                                    ? "bg-indigo-600 text-white"
                                    : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                                }`}
                        >
                            <span className="block text-sm font-semibold">
                                {k.emoji} {k.label}
                            </span>
                            <span className={`block text-[11px] ${kind === k.id ? "text-white/80" : "text-neutral-500"}`}>
                                {k.note}
                            </span>
                        </button>
                    ))}
                </div>

                <input
                    className={inputCls}
                    placeholder="이름 (예: 신한 신용카드, 카카오뱅크 체크)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />

                {kind === "credit" && (
                    <div className="space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <p className="mb-1 px-1 text-xs text-neutral-500">결제일 (매월 며칠)</p>
                                <input
                                    className={inputCls}
                                    inputMode="numeric"
                                    value={payDay}
                                    onChange={(e) => setPayDay(e.target.value.replace(/\D/g, "").slice(0, 2))}
                                />
                            </div>
                            <div>
                                <p className="mb-1 px-1 text-xs text-neutral-500">이용 시작일</p>
                                <input
                                    className={inputCls}
                                    inputMode="numeric"
                                    value={start}
                                    onChange={(e) => setStart(e.target.value.replace(/\D/g, "").slice(0, 2))}
                                />
                            </div>
                        </div>
                        <div>
                            <p className="mb-1 px-1 text-xs text-neutral-500">결제월 (이용 시작 달 기준)</p>
                            <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
                                {([1, 2] as const).map((o) => (
                                    <button
                                        key={o}
                                        onClick={() => setOffset(o)}
                                        className={`h-10 rounded-xl text-sm font-semibold transition ${offset === o ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                                            }`}
                                    >
                                        {o === 1 ? "다음 달" : "다다음 달"}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {validDays && <p className="text-xs text-neutral-500">{example(S, P, offset)}</p>}
                        <p className="text-xs text-neutral-500">카드사 앱에서 확인한 이용 기간과 결제일을 그대로 입력해 주세요.</p>
                    </div>
                )}

                <div>
                    <p className="mb-1 px-1 text-xs text-neutral-500">자동 지정 (선택) · 이 앱의 결제 알림을 자동으로 연결해요</p>
                    <input
                        className={inputCls}
                        placeholder="앱 패키지 앞부분 (예: com.kbcard)"
                        value={prefix}
                        onChange={(e) => setPrefix(e.target.value)}
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {PRESETS.map(([p, label]) => (
                            <button
                                key={p}
                                onClick={() => setPrefix(p)}
                                className={`h-8 rounded-full px-3 text-xs font-medium ${prefix === p
                                        ? "bg-indigo-600 text-white"
                                        : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                                    }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-neutral-500">
                        은행 앱은 이체·자동이체 알림도 함께 와요. 카드 결제만 오는 앱에 연결하는 걸 추천해요.
                    </p>
                </div>

                {error && <p className="text-sm text-red-500">{error}</p>}
                <div className="flex gap-2 pt-1">
                    {draft.id && (
                        <button
                            onClick={remove}
                            className="h-12 shrink-0 rounded-2xl bg-red-50 px-4 text-sm font-semibold text-red-500 active:bg-red-100 dark:bg-red-500/15"
                        >
                            삭제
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

export function PaymentMethods({ methods, onChanged }: { methods: PayMethod[]; onChanged: () => void }) {
    const [form, setForm] = useState<Draft | null>(null);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [busy, setBusy] = useState(false);

    const blank: Draft = { name: "", kind: "credit", payDay: "25", start: "1", offset: 1, prefix: "" };

    const applyAll = async () => {
        setBusy(true);
        setMsg(null);
        const { data, error } = await supabase.rpc("apply_payment_methods", { replace_existing: false });
        setBusy(false);
        if (error) return setMsg({ ok: false, text: error.message });
        const n = Number(data ?? 0);
        setMsg({ ok: true, text: n > 0 ? `${n}건에 결제수단을 지정했어요` : "새로 지정된 내역이 없어요" });
        if (n > 0) onChanged();
    };

    return (
        <section className={card}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">결제수단</h2>
                <button
                    onClick={() => setForm(blank)}
                    className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white"
                    style={{ backgroundImage: gradient }}
                >
                    <Plus size={15} /> 추가
                </button>
            </div>
            <p className="mt-1 text-sm text-neutral-500">
                카드 청구 예정과 연말정산 계산에 쓰여요. 앱 패키지를 연결하면 결제 알림에 자동으로 지정돼요.
            </p>

            {methods.length === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-500">등록한 결제수단이 없어요</p>
            ) : (
                <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
                    {methods.map((m) => {
                        const k = payKind(m.kind);
                        return (
                            <li key={m.id} className="flex items-center gap-3 py-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-xl dark:bg-neutral-800">
                                    {k.emoji}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{m.name}</p>
                                    <p className="truncate text-xs text-neutral-500">
                                        {k.label}
                                        {m.kind === "credit" && m.pay_day ? ` · 결제일 ${m.pay_day}일` : ""}
                                        {m.match_prefix ? ` · 자동 ${m.match_prefix}` : ""}
                                    </p>
                                </div>
                                <button
                                    onClick={() =>
                                        setForm({
                                            id: m.id,
                                            name: m.name,
                                            kind: m.kind,
                                            payDay: String(m.pay_day ?? 25),
                                            start: String(m.cycle_start_day ?? 1),
                                            offset: m.pay_offset === 2 ? 2 : 1,
                                            prefix: m.match_prefix,
                                        })
                                    }
                                    aria-label={`${m.name} 수정`}
                                    className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
                                >
                                    <Pencil size={17} />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {methods.some((m) => m.match_prefix) && (
                <button
                    onClick={applyAll}
                    disabled={busy}
                    className="mt-3 h-11 w-full rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
                >
                    {busy ? "적용 중..." : "결제수단이 없는 기존 내역에 적용"}
                </button>
            )}
            {msg && (
                <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
            )}

            {form && (
                <MethodForm key={form.id ?? "new"} draft={form} onClose={() => setForm(null)} onSaved={onChanged} />
            )}
        </section>
    );
}