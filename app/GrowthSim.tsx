"use client";
import { useMemo, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { card, inputCls } from "./ui";
import { ChartTip } from "./ChartTip";
import { supabase, won } from "./lib";
import { currentYM, useStartDay } from "./period";
import { aggregate, fetchPastRows } from "./health";

const money = (v: string) => (v === "" ? "" : Number(v).toLocaleString("ko-KR"));

function grow(start: number, monthly: number, rate: number, years: number, growth: number, infl: number, target: number) {
    const rm = Math.pow(1 + rate / 100, 1 / 12) - 1;
    let bal = start;
    let principal = start;
    let contrib = monthly;
    const pts = [{ year: 0, label: "지금", total: Math.round(start), principal: Math.round(start), real: Math.round(start) }];
    let hit: number | null = target > 0 && start >= target ? 0 : null;
    const horizon = Math.max(years * 12, target > 0 ? 600 : 0);
    for (let m = 1; m <= horizon; m++) {
        bal = bal * (1 + rm) + contrib;
        principal += contrib;
        if (hit === null && target > 0 && bal >= target) hit = m;
        if (m % 12 === 0) {
            const y = m / 12;
            if (m <= years * 12) {
                pts.push({
                    year: y,
                    label: `${y}년`,
                    total: Math.round(bal),
                    principal: Math.round(principal),
                    real: Math.round(bal / Math.pow(1 + infl / 100, y)),
                });
            }
            contrib *= 1 + growth / 100;
        }
        if (m === years * 12 && (target <= 0 || hit !== null)) break;
    }
    return { pts, hit };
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

export function GrowthSim() {
    const s = useStartDay();
    const [start, setStart] = useState("10000000");
    const [monthly, setMonthly] = useState("500000");
    const [rate, setRate] = useState("5");
    const [years, setYears] = useState("20");
    const [growth, setGrowth] = useState("0");
    const [infl, setInfl] = useState("0");
    const [target, setTarget] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);

    const loadAssets = async () => {
        setBusy(true);
        setNote("");
        const { data, error } = await supabase
            .from("accounts")
            .select("balance")
            .in("kind", ["bank", "cash", "invest", "other"]);
        setBusy(false);
        if (error) return setNote("자산을 불러오지 못했어요");
        const sum = (data ?? []).reduce((a, r) => a + Number(r.balance), 0);
        if (sum <= 0) return setNote("자산 탭에 등록된 자산이 없어요");
        setStart(String(sum));
    };

    const loadSaving = async () => {
        setBusy(true);
        setNote("");
        const cur = currentYM(s);
        const res = await fetchPastRows(s, cur);
        setBusy(false);
        if (res.error) return setNote("내역을 불러오지 못했어요");
        const per = aggregate(res.data, s, cur).filter((p) => p.inc > 0 || p.exp > 0);
        if (per.length === 0) return setNote("끝난 기간의 기록이 아직 없어요");
        const avg = per.reduce((a, p) => a + (p.inc - p.exp), 0) / per.length;
        setMonthly(String(Math.max(0, Math.round(avg / 10_000) * 10_000)));
        if (avg < 0) setNote("최근 지출이 수입보다 많아서 0원으로 넣었어요");
    };

    const Y = Math.min(60, Math.max(1, Number(years || 0)));
    const r = useMemo(
        () => grow(Number(start || 0), Number(monthly || 0), Number(rate || 0), Y, Number(growth || 0), Number(infl || 0), Number(target || 0)),
        [start, monthly, rate, Y, growth, infl, target]
    );
    const last = r.pts[r.pts.length - 1];
    const gain = last.total - last.principal;
    const showReal = Number(infl || 0) > 0;
    const rows = r.pts.filter((p) => p.year === 0 || (Y <= 10 ? true : p.year % 5 === 0 || p.year === Y));

    return (
        <div className="space-y-4">
            <section className={card}>
                <h2 className="font-bold">자산 성장 시뮬레이터</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                        <Field label="현재 자산" value={start} onChange={setStart} suffix="원" />
                    </div>
                    <div className="col-span-2">
                        <Field label="매달 저축·투자액" value={monthly} onChange={setMonthly} suffix="원" />
                    </div>
                    <Field label="연 수익률" value={rate} onChange={setRate} suffix="%" decimal />
                    <Field label="기간" value={years} onChange={setYears} suffix="년" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button
                        onClick={loadAssets}
                        disabled={busy}
                        className="h-9 rounded-full bg-neutral-100 px-3 text-sm font-medium active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
                    >
                        내 자산에서 가져오기
                    </button>
                    <button
                        onClick={loadSaving}
                        disabled={busy}
                        className="h-9 rounded-full bg-neutral-100 px-3 text-sm font-medium active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
                    >
                        최근 평균 저축액 넣기
                    </button>
                </div>
                {note && <p className="mt-2 text-xs text-neutral-500">{note}</p>}

                <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-medium text-indigo-600 dark:text-indigo-300">
                        세부 조건 (저축 증가율, 물가, 목표)
                    </summary>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                        <Field label="월 저축액 연 증가율" value={growth} onChange={setGrowth} suffix="%" decimal />
                        <Field label="물가상승률" value={infl} onChange={setInfl} suffix="%" decimal />
                        <div className="col-span-2">
                            <Field label="목표 자산 (도달 시점 계산)" value={target} onChange={setTarget} suffix="원" />
                        </div>
                    </div>
                </details>
            </section>

            <section className={card}>
                <p className="text-xs text-neutral-500">{Y}년 뒤 예상 자산</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums">{won(last.total)}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <p className="text-xs text-neutral-500">모은 원금</p>
                        <p className="font-bold tabular-nums">{won(last.principal)}</p>
                    </div>
                    <div>
                        <p className="text-xs text-neutral-500">불어난 수익</p>
                        <p className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{won(Math.max(0, gain))}</p>
                    </div>
                </div>
                {showReal && (
                    <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
                        물가 {infl}%를 반영한 지금 가치로는 약 <b>{won(last.real)}</b>이에요.
                    </p>
                )}
                {Number(target || 0) > 0 && (
                    <p className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200">
                        {r.hit === null
                            ? "50년 안에는 목표 자산에 도달하기 어려워요. 저축액이나 수익률을 조정해 보세요."
                            : r.hit === 0
                                ? "이미 목표 자산을 넘었어요"
                                : `${Math.floor(r.hit / 12) > 0 ? `${Math.floor(r.hit / 12)}년 ` : ""}${r.hit % 12 > 0 ? `${r.hit % 12}개월 ` : ""}뒤에 ${won(Number(target))}에 도달해요`}
                    </p>
                )}

                <div className="mt-4 h-60">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={r.pts}>
                            <XAxis
                                dataKey="label"
                                tick={{ fill: "#9ca3af", fontSize: 11 }}
                                tickLine={false}
                                axisLine={false}
                                interval={Math.max(0, Math.floor(r.pts.length / 6) - 1)}
                            />
                            <YAxis hide domain={[0, "auto"]} />
                            <Tooltip
                                content={
                                    <ChartTip
                                        names={{ total: "예상 자산", principal: "모은 원금", real: "지금 가치" }}
                                        title={(l) => String(l ?? "")}
                                    />
                                }
                            />
                            <Line type="monotone" dataKey="principal" stroke="#9ca3af" strokeDasharray="5 5" dot={false} strokeWidth={1.5} />
                            {showReal && <Line type="monotone" dataKey="real" stroke="#f59e0b" strokeDasharray="3 4" dot={false} strokeWidth={1.5} />}
                            <Line type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={3} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                    <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-indigo-500" />예상 자산</span>
                    <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dashed border-neutral-400" />모은 원금</span>
                    {showReal && (
                        <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dotted border-amber-500" />지금 가치</span>
                    )}
                </div>
            </section>

            <section className={card}>
                <h2 className="font-bold">연도별 예상</h2>
                <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[360px] text-sm tabular-nums">
                        <thead>
                            <tr className="text-xs text-neutral-500">
                                <th className="py-2 text-left font-medium">시점</th>
                                <th className="py-2 text-right font-medium">예상 자산</th>
                                <th className="py-2 text-right font-medium">원금</th>
                                <th className="py-2 text-right font-medium">수익</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((p) => (
                                <tr key={p.year} className="border-t border-neutral-100 dark:border-neutral-800">
                                    <td className="py-2">{p.label}</td>
                                    <td className="py-2 text-right font-semibold">{won(p.total)}</td>
                                    <td className="py-2 text-right">{won(p.principal)}</td>
                                    <td className="py-2 text-right">{won(Math.max(0, p.total - p.principal))}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
            <p className="px-1 text-xs text-neutral-500">
                일정한 수익률을 가정한 계산이에요. 실제 수익은 해마다 다르고 세금·수수료는 반영하지 않아요.
            </p>
        </div>
    );
}