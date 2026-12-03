import { addDays, dayStart, diffDays } from "./range";
import { currentYM, periodEnd, periodStart, shiftYM } from "./period";

export type CKind = "nospend" | "cat_cap" | "daily_cap";
export type Challenge = {
    id: string;
    name: string;
    emoji: string;
    kind: CKind;
    period: "week" | "month";
    metric: "days" | "count" | "amount";
    target: number;
    category_id: string | null;
    created_at: string;
};
export type Ex = { amount: number; category_id: string | null; occurred_at: string };
export type PeriodInfo = { start: Date; end: Date; label: string };
export type Res = PeriodInfo & { value: number; ok: boolean; done: boolean; current: boolean };

const md = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`;

// 최근 n개 기간 (마지막이 지금 기간). 주는 월요일 시작, 월은 설정한 월 시작일 기준
export function periodsFor(period: "week" | "month", s: number, n = 12, now = new Date()): PeriodInfo[] {
    const out: PeriodInfo[] = [];
    if (period === "week") {
        const t = dayStart(now);
        const mon = addDays(t, -((t.getDay() + 6) % 7));
        for (let k = -(n - 1); k <= 0; k++) {
            const start = addDays(mon, 7 * k);
            const end = addDays(start, 7);
            out.push({ start, end, label: `${md(start)} ~ ${md(addDays(end, -1))}` });
        }
    } else {
        const cur = currentYM(s);
        for (let k = -(n - 1); k <= 0; k++) {
            const ym = shiftYM(cur, k);
            out.push({ start: periodStart(ym, s), end: periodEnd(ym, s), label: `${ym.m + 1}월` });
        }
    }
    return out;
}

export function evaluate(ch: Challenge, ex: Ex[], periods: PeriodInfo[], now = new Date()): Res[] {
    const nowMs = now.getTime();
    const today = dayStart(now);
    return periods.map((p) => {
        const a = p.start.getTime();
        const b = p.end.getTime();
        const current = nowMs >= a && nowMs < b;
        const done = nowMs >= b;
        const days = Math.max(1, diffDays(p.start, p.end));
        const elapsed = current ? Math.min(days, diffDays(p.start, today) + 1) : days;

        const mine = ex.filter((e) => {
            const t = new Date(e.occurred_at).getTime();
            if (t < a || t >= b) return false;
            return ch.kind === "cat_cap" && ch.category_id ? e.category_id === ch.category_id : true;
        });

        let value = 0;
        let ok = false;
        if (ch.kind === "nospend") {
            const spent = new Set(mine.map((e) => diffDays(p.start, dayStart(new Date(e.occurred_at)))));
            let free = 0;
            for (let i = 0; i < elapsed; i++) if (!spent.has(i)) free++;
            value = free;
            ok = free >= Math.min(ch.target, days);
        } else if (ch.kind === "cat_cap") {
            value = ch.metric === "count" ? mine.length : mine.reduce((s, e) => s + Number(e.amount), 0);
            ok = value <= ch.target;
        } else {
            const byDay = new Map<number, number>();
            for (const e of mine) {
                const i = diffDays(p.start, dayStart(new Date(e.occurred_at)));
                byDay.set(i, (byDay.get(i) ?? 0) + Number(e.amount));
            }
            value = Math.max(0, ...Array.from(byDay.values()));
            ok = value <= ch.target;
        }
        return { ...p, value, ok, done, current };
    });
}

export function summarize(ch: Challenge, res: Res[]) {
    const created = dayStart(new Date(ch.created_at)).getTime();
    // 만든 날 이후에 시작해서 끝난 기간만 기록으로 셈
    const past = res.filter((r) => r.done && r.start.getTime() >= created);
    let streak = 0;
    for (let i = past.length - 1; i >= 0 && past[i].ok; i--) streak++;
    let best = 0;
    let run = 0;
    for (const r of past) {
        run = r.ok ? run + 1 : 0;
        best = Math.max(best, run);
    }
    const total = past.filter((r) => r.ok).length;
    const badges: { emoji: string; label: string }[] = [];
    if (total >= 1) badges.push({ emoji: "🌱", label: "첫 성공" });
    if (best >= 3) badges.push({ emoji: "🔥", label: "3연속" });
    if (best >= 5) badges.push({ emoji: "🏅", label: "5연속" });
    if (total >= 10) badges.push({ emoji: "🏆", label: "10회 성공" });
    return { past, streak, best, total, badges };
}