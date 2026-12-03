"use client";
import { useEffect, useMemo, useState } from "react";
import { card } from "./ui";
import { fetchAll, supabase, won } from "./lib";
import { PayMethod, useMeta } from "./meta";
import { clampedDate, daysUntil } from "./schedule";
import { dayStart } from "./range";

type Row = { amount: number; payment_method_id: string; occurred_at: string };
type Cycle = { start: Date; end: Date; pay: Date };

const DAY = 86_400_000;
const md = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`;

function cyclesOf(m: PayMethod, today: Date): Cycle[] {
    const S = m.cycle_start_day ?? 1;
    const P = m.pay_day ?? 25;
    const off = m.pay_offset ?? 1;
    const out: Cycle[] = [];
    for (let k = -6; k <= 2; k++) {
        const b = new Date(today.getFullYear(), today.getMonth() + k, 1);
        const y = b.getFullYear();
        const mo = b.getMonth();
        out.push({ start: clampedDate(y, mo, S), end: clampedDate(y, mo + 1, S), pay: clampedDate(y, mo + off, P) });
    }
    return out.filter((c) => c.pay >= today).sort((a, b) => a.pay.getTime() - b.pay.getTime()).slice(0, 2);
}

export function CardBillsView() {
    const { methods } = useMeta();
    const cards = useMemo(
        () => methods.filter((m) => m.kind === "credit" && m.pay_day && m.cycle_start_day),
        [methods]
    );
    const [rows, setRows] = useState<Row[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (cards.length === 0) {
            setRows([]);
            return;
        }
        let alive = true;
        (async () => {
            const today = dayStart(new Date());
            const starts = cards.flatMap((c) => cyclesOf(c, today)).map((c) => c.start.getTime());
            const from = starts.length ? new Date(Math.min(...starts)) : new Date(today.getTime() - 60 * DAY);
            const res = await fetchAll<Row>((f, t) =>
                supabase
                    .from("transactions")
                    .select("amount, payment_method_id, occurred_at")
                    .eq("type", "expense")
                    .is("deleted_at", null)
                    .in("payment_method_id", cards.map((c) => c.id))
                    .gte("occurred_at", from.toISOString())
                    .order("occurred_at", { ascending: false })
                    .order("id")
                    .range(f, t)
            );
            if (!alive) return;
            setFailed(!!res.error);
            setRows(res.error ? [] : res.data);
        })();
        return () => {
            alive = false;
        };
    }, [cards]);

    const data = useMemo(() => {
        if (!rows) return null;
        const today = dayStart(new Date());
        const now = Date.now();
        let soon = 0;
        const list = cards.map((c) => {
            const cycles = cyclesOf(c, today).map((cy) => {
                const a = cy.start.getTime();
                const b = cy.end.getTime();
                const sum = rows
                    .filter((r) => r.payment_method_id === c.id)
                    .reduce((s, r) => {
                        const t = new Date(r.occurred_at).getTime();
                        return t >= a && t < b ? s + Number(r.amount) : s;
                    }, 0);
                return { ...cy, sum, ended: now >= b, daysLeft: Math.max(0, Math.ceil((b - now) / DAY)) };
            });
            if (cycles[0] && daysUntil(cycles[0].pay) <= 30) soon += cycles[0].sum;
            return { c, cycles };
        });
        return { list, soon };
    }, [rows, cards]);

    return (
        <div className="fade-in space-y-4">
            {cards.length === 0 ? (
                <div className={`${card} py-12 text-center text-neutral-500`}>
                    <p className="text-3xl">💳</p>
                    <p className="mt-2 text-sm">
                        설정 → 결제수단에서 신용카드를 등록하고 결제일과 이용 시작일을 넣으면 청구 예정액을 계산해요.
                    </p>
                </div>
            ) : !data ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
            ) : failed ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
                    불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
                </div>
            ) : (
                <>
                    <section className={card}>
                        <p className="text-xs text-neutral-500">30일 안에 결제될 카드값</p>
                        <p className="mt-1 text-3xl font-extrabold tabular-nums">{won(data.soon)}</p>
                        <p className="mt-1 text-xs text-neutral-500">결제수단이 지정된 내역만 계산해요.</p>
                    </section>

                    {data.list.map(({ c, cycles }) => (
                        <section key={c.id} className={card}>
                            <h2 className="font-bold">💳 {c.name}</h2>
                            {cycles.length === 0 ? (
                                <p className="py-6 text-center text-sm text-neutral-500">결제일 정보를 확인해 주세요</p>
                            ) : (
                                <>
                                    {(() => {
                                        const cy = cycles[0];
                                        const d = daysUntil(cy.pay);
                                        return (
                                            <div className="mt-3">
                                                <p className="text-sm text-neutral-500">
                                                    다음 결제일 {cy.pay.getMonth() + 1}월 {cy.pay.getDate()}일 ·{" "}
                                                    <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                                                        {d === 0 ? "오늘" : `D-${d}`}
                                                    </span>
                                                </p>
                                                <p className="mt-1 text-3xl font-extrabold tabular-nums">{won(cy.sum)}</p>
                                                <p className="mt-1 text-xs text-neutral-500">
                                                    이용 기간 {md(cy.start)} ~ {md(new Date(cy.end.getTime() - DAY))} ·{" "}
                                                    {cy.ended ? "이용 기간이 끝나서 확정에 가까워요" : `이용 중 · ${cy.daysLeft}일 남았고 지금까지 금액이에요`}
                                                </p>
                                            </div>
                                        );
                                    })()}
                                    {cycles[1] && (
                                        <div className="mt-4 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                                            <p className="text-xs text-neutral-500">
                                                그다음 결제일 {cycles[1].pay.getMonth() + 1}월 {cycles[1].pay.getDate()}일 · 이용 기간{" "}
                                                {md(cycles[1].start)} ~ {md(new Date(cycles[1].end.getTime() - DAY))}
                                            </p>
                                            <p className="mt-0.5 font-bold tabular-nums">지금까지 {won(cycles[1].sum)}</p>
                                        </div>
                                    )}
                                </>
                            )}
                        </section>
                    ))}
                </>
            )}
        </div>
    );
}