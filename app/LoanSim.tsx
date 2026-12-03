"use client";
import { useMemo, useState } from "react";
import { card, inputCls } from "./ui";
import { won } from "./lib";

type Method = "annuity" | "principal" | "bullet";
type Row = { m: number; pay: number; interest: number; principal: number; balance: number };

const METHODS: { id: Method; label: string; note: string }[] = [
    { id: "annuity", label: "원리금균등", note: "매달 같은 금액을 내요" },
    { id: "principal", label: "원금균등", note: "처음이 많고 점점 줄어요" },
    { id: "bullet", label: "만기일시", note: "이자만 내다 마지막에 원금을 갚아요" },
];

const money = (v: string) => (v === "" ? "" : Number(v).toLocaleString("ko-KR"));
const r0 = (n: number) => won(Math.round(n));

function simulate(
    P: number,
    rate: number,
    months: number,
    grace: number,
    method: Method,
    pre?: { m: number; amount: number; fee: number }
) {
    const r = rate / 100 / 12;
    const n = Math.max(1, months - grace);
    const pmt = method === "annuity" ? (r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n))) : 0;
    const rows: Row[] = [];
    let bal = P;
    let totalInterest = 0;
    let fee = 0;
    for (let m = 1; m <= 1200 && bal > 0.5; m++) {
        const interest = bal * r;
        let princ = 0;
        if (method === "bullet") princ = m >= months ? bal : 0;
        else if (m <= grace) princ = 0;
        else if (method === "annuity") princ = Math.min(bal, pmt - interest);
        else princ = Math.min(bal, P / n);
        if (pre && m === pre.m) {
            const extra = Math.min(pre.amount, Math.max(0, bal - princ));
            princ += extra;
            fee += (extra * pre.fee) / 100;
        }
        bal -= princ;
        if (bal < 0.5) bal = 0;
        totalInterest += interest;
        rows.push({ m, pay: interest + princ, interest, principal: princ, balance: bal });
    }
    return { rows, totalInterest, fee };
}

function Field({
    label,
    value,
    onChange,
    suffix,
    decimal,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    suffix?: string;
    decimal?: boolean;
}) {
    return (
        <div>
            <p className="mb-1 px-1 text-xs text-neutral-500">{label}</p>
            <div className="relative">
                <input
                    className={`${inputCls} ${suffix ? "pr-10" : ""}`}
                    inputMode={decimal ? "decimal" : "numeric"}
                    value={decimal ? value : money(value)}
                    onChange={(e) =>
                        onChange(decimal ? e.target.value.replace(/[^0-9.]/g, "").slice(0, 6) : e.target.value.replace(/\D/g, "").slice(0, 13))
                    }
                />
                {suffix && (
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                        {suffix}
                    </span>
                )}
            </div>
        </div>
    );
}

export function LoanSim() {
    const [principal, setPrincipal] = useState("100000000");
    const [rate, setRate] = useState("4.5");
    const [term, setTerm] = useState("240");
    const [grace, setGrace] = useState("0");
    const [method, setMethod] = useState<Method>("annuity");
    const [preM, setPreM] = useState("");
    const [preAmt, setPreAmt] = useState("");
    const [preFee, setPreFee] = useState("0");
    const [showAll, setShowAll] = useState(false);

    const P = Number(principal || 0);
    const R = Number(rate || 0);
    const T = Math.min(600, Number(term || 0));
    const G = Math.min(Number(grace || 0), Math.max(0, T - 1));
    const valid = P > 0 && T >= 1;

    const calc = useMemo(() => {
        if (!valid) return null;
        const base = simulate(P, R, T, G, method);
        const compare = METHODS.map((m) => {
            const r = simulate(P, R, T, G, m.id);
            return { ...m, first: r.rows[0]?.pay ?? 0, last: r.rows[r.rows.length - 1]?.pay ?? 0, interest: r.totalInterest };
        });
        const pm = Number(preM || 0);
        const pa = Number(preAmt || 0);
        let pre: null | { saved: number; fee: number; net: number; shortened: number; rows: Row[] } = null;
        if (pa > 0 && pm >= 1 && pm <= T) {
            const p = simulate(P, R, T, G, method, { m: pm, amount: pa, fee: Number(preFee || 0) });
            const saved = base.totalInterest - p.totalInterest;
            pre = { saved, fee: p.fee, net: saved - p.fee, shortened: base.rows.length - p.rows.length, rows: p.rows };
        }
        return { base, compare, pre };
    }, [valid, P, R, T, G, method, preM, preAmt, preFee]);

    const rows = calc ? (calc.pre ? calc.pre.rows : calc.base.rows) : [];
    const first = calc?.base.rows[0]?.pay ?? 0;
    const last = calc?.base.rows[calc.base.rows.length - 1]?.pay ?? 0;
    const years = Math.floor(T / 12);
    const rem = T % 12;

    return (
        <div className="space-y-4">
            <section className={card}>
                <h2 className="font-bold">대출 상환 시뮬레이터</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                        <Field label="대출 원금" value={principal} onChange={setPrincipal} suffix="원" />
                    </div>
                    <Field label="연 이율" value={rate} onChange={setRate} suffix="%" decimal />
                    <Field label="상환 기간" value={term} onChange={setTerm} suffix="개월" />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {[12, 36, 60, 120, 240, 360].map((m) => (
                        <button
                            key={m}
                            onClick={() => setTerm(String(m))}
                            className={`h-8 rounded-full px-3 text-xs font-medium ${T === m ? "bg-indigo-600 text-white" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                                }`}
                        >
                            {m >= 12 ? `${m / 12}년` : `${m}개월`}
                        </button>
                    ))}
                </div>
                {valid && (
                    <p className="mt-2 text-xs text-neutral-500">
                        {years > 0 ? `${years}년 ` : ""}
                        {rem > 0 ? `${rem}개월` : ""} ({T}개월)
                    </p>
                )}
                <div className="mt-3">
                    <Field label="거치 기간 (이자만 내는 기간, 없으면 0)" value={grace} onChange={setGrace} suffix="개월" />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                    {METHODS.map((m) => (
                        <button
                            key={m.id}
                            onClick={() => setMethod(m.id)}
                            className={`rounded-2xl px-2 py-2.5 text-center transition ${method === m.id ? "bg-indigo-600 text-white" : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                                }`}
                        >
                            <span className="block text-sm font-semibold">{m.label}</span>
                        </button>
                    ))}
                </div>
                <p className="mt-2 text-xs text-neutral-500">{METHODS.find((m) => m.id === method)?.note}</p>
            </section>

            {!calc ? (
                <section className={`${card} py-10 text-center text-sm text-neutral-500`}>원금과 기간을 입력해 주세요</section>
            ) : (
                <>
                    <section className={card}>
                        <p className="text-xs text-neutral-500">
                            {method === "annuity" ? "월 납입액" : method === "principal" ? "월 납입액 (첫 달 → 마지막 달)" : "월 이자 / 만기 상환액"}
                        </p>
                        <p className="mt-1 text-3xl font-extrabold tabular-nums">
                            {method === "annuity"
                                ? r0(calc.base.rows[G]?.pay ?? first)
                                : method === "principal"
                                    ? `${r0(first)} → ${r0(last)}`
                                    : `${r0(first)} / ${r0(last)}`}
                        </p>
                        {G > 0 && method === "annuity" && (
                            <p className="mt-1 text-xs text-neutral-500">처음 {G}개월은 이자 {r0(first)}만 내요.</p>
                        )}
                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <p className="text-xs text-neutral-500">총 이자</p>
                                <p className="font-bold tabular-nums">{r0(calc.base.totalInterest)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-neutral-500">총 납입액</p>
                                <p className="font-bold tabular-nums">{r0(P + calc.base.totalInterest)}</p>
                            </div>
                        </div>
                    </section>

                    <section className={card}>
                        <h2 className="font-bold">상환 방식 비교</h2>
                        <div className="mt-2 overflow-x-auto">
                            <table className="w-full min-w-[420px] text-sm tabular-nums">
                                <thead>
                                    <tr className="text-xs text-neutral-500">
                                        <th className="py-2 text-left font-medium">방식</th>
                                        <th className="py-2 text-right font-medium">첫 달</th>
                                        <th className="py-2 text-right font-medium">마지막 달</th>
                                        <th className="py-2 text-right font-medium">총 이자</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {calc.compare.map((c) => (
                                        <tr key={c.id} className={`border-t border-neutral-100 dark:border-neutral-800 ${c.id === method ? "font-semibold" : ""}`}>
                                            <td className="py-2">{c.label}</td>
                                            <td className="py-2 text-right">{r0(c.first)}</td>
                                            <td className="py-2 text-right">{r0(c.last)}</td>
                                            <td className="py-2 text-right">{r0(c.interest)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className={card}>
                        <h2 className="font-bold">중도상환</h2>
                        <p className="mt-1 text-sm text-neutral-500">
                            일부를 미리 갚으면 이자가 얼마나 줄어드는지 계산해요. 월 납입 방식은 유지하고 기간이 줄어드는 것으로 봐요.
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            <Field label="몇 회차에 갚을까요" value={preM} onChange={setPreM} suffix="회차" />
                            <Field label="갚을 금액" value={preAmt} onChange={setPreAmt} suffix="원" />
                            <div className="col-span-2">
                                <Field label="중도상환수수료율 (계약서 기준)" value={preFee} onChange={setPreFee} suffix="%" decimal />
                            </div>
                        </div>
                        {calc.pre && (
                            <div className="mt-3 space-y-1 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
                                <p className="tabular-nums">이자 절감 {r0(calc.pre.saved)}</p>
                                <p className="tabular-nums">중도상환수수료 {r0(calc.pre.fee)}</p>
                                <p className="text-base font-bold tabular-nums">
                                    실제 절감액 {calc.pre.net >= 0 ? "" : "-"}
                                    {r0(Math.abs(calc.pre.net))}
                                </p>
                                {calc.pre.shortened > 0 && <p>상환이 {calc.pre.shortened}개월 빨리 끝나요</p>}
                            </div>
                        )}
                    </section>

                    <section className={card}>
                        <h2 className="font-bold">상환 스케줄{calc.pre ? " (중도상환 반영)" : ""}</h2>
                        <div className="mt-2 max-h-96 overflow-auto rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
                            <table className="w-full min-w-[480px] text-xs tabular-nums">
                                <thead className="sticky top-0 bg-neutral-50 text-neutral-500 dark:bg-neutral-800">
                                    <tr>
                                        <th className="px-3 py-2 text-left font-medium">회차</th>
                                        <th className="px-3 py-2 text-right font-medium">납입액</th>
                                        <th className="px-3 py-2 text-right font-medium">원금</th>
                                        <th className="px-3 py-2 text-right font-medium">이자</th>
                                        <th className="px-3 py-2 text-right font-medium">잔액</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(showAll ? rows.slice(0, 600) : rows.slice(0, 12)).map((r) => (
                                        <tr key={r.m} className="border-t border-neutral-100 dark:border-neutral-800">
                                            <td className="px-3 py-1.5">{r.m}</td>
                                            <td className="px-3 py-1.5 text-right">{r0(r.pay)}</td>
                                            <td className="px-3 py-1.5 text-right">{r0(r.principal)}</td>
                                            <td className="px-3 py-1.5 text-right">{r0(r.interest)}</td>
                                            <td className="px-3 py-1.5 text-right">{r0(r.balance)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {rows.length > 12 && (
                            <button
                                onClick={() => setShowAll((v) => !v)}
                                className="mt-2 h-10 w-full rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
                            >
                                {showAll ? "처음 12회차만 보기" : `전체 ${rows.length}회차 보기`}
                            </button>
                        )}
                    </section>
                    <p className="px-1 text-xs text-neutral-500">
                        월 단위 이자를 단순 계산한 참고용 결과예요. 실제 금액은 은행의 일수 계산, 금리 변동, 수수료에 따라 달라요.
                    </p>
                </>
            )}
        </div>
    );
}