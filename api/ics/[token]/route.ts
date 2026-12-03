import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

type Rec = { name: string; amount: number; type: string; day: number; start: string };
type Inst = { name: string; kind: string; amount: number; total: number; paid: number; day: number; start: string };
type Card = { name: string; day: number };
type Feed = { recurring: Rec[]; installments: Inst[]; cards: Card[] };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const comma = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const esc = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// 한 줄이 75바이트를 넘지 않도록 접음
function fold(line: string): string {
    const enc = new TextEncoder();
    let out = "";
    let cur = "";
    let bytes = 0;
    for (const ch of line) {
        const b = enc.encode(ch).length;
        if (bytes + b > 74) {
            out += `${cur}\r\n `;
            cur = "";
            bytes = 1;
        }
        cur += ch;
        bytes += b;
    }
    return out + cur;
}

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
    const { token: raw } = await ctx.params;
    const token = raw.replace(/\.ics$/i, "");
    if (!/^[a-f0-9]{32,128}$/.test(token)) return new Response("Not found", { status: 404 });

    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { persistSession: false },
    });
    const { data, error } = await sb.rpc("ics_events", { p_token: token });
    if (error) return new Response("Error", { status: 502 });
    if (!data) return new Response("Not found", { status: 404 });
    const feed = data as Feed;

    const showAmt = new URL(req.url).searchParams.get("a") !== "0";
    const kst = new Date(Date.now() + 9 * 3_600_000);
    const ty = kst.getUTCFullYear();
    const tm = kst.getUTCMonth();
    const todayMs = Date.UTC(ty, tm, kst.getUTCDate());

    const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const mk = (y: number, m: number, d: number) => {
        const b = new Date(Date.UTC(y, m, 1));
        const yy = b.getUTCFullYear();
        const mm = b.getUTCMonth();
        return new Date(Date.UTC(yy, mm, Math.min(d, lastDay(yy, mm))));
    };

    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines: string[] = [];
    const add = (uid: string, d: Date, summary: string, desc: string) => {
        const next = new Date(d.getTime() + 86_400_000);
        lines.push(
            "BEGIN:VEVENT",
            `UID:${uid}@chagok`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${ymd(d)}`,
            `DTEND;VALUE=DATE:${ymd(next)}`,
            `SUMMARY:${esc(summary)}`,
            `DESCRIPTION:${esc(desc)}`,
            "TRANSP:TRANSPARENT",
            "END:VEVENT"
        );
    };

    feed.recurring.forEach((r, i) => {
        const sy = Number(r.start.slice(0, 4));
        const sm = Number(r.start.slice(5, 7)) - 1;
        const income = r.type === "income";
        for (let k = 0; k < 24; k++) {
            const d = mk(ty, tm + k, r.day);
            if (d.getUTCFullYear() * 12 + d.getUTCMonth() < sy * 12 + sm) continue;
            if (d.getTime() < todayMs) continue;
            const amt = `${income ? "+" : "-"}${comma(Number(r.amount))}원`;
            add(
                `rec-${i}-${ymd(d)}`,
                d,
                `${income ? "💰" : "🔁"} ${r.name}${showAmt ? ` ${amt}` : ""}`,
                `반복 ${income ? "수입" : "지출"} · ${amt}`
            );
        }
    });

    feed.installments.forEach((it, i) => {
        const sy = Number(it.start.slice(0, 4));
        const sm = Number(it.start.slice(5, 7)) - 1;
        let n = 0;
        for (let k = it.paid; k < it.total && n < 36; k++) {
            const d = mk(sy, sm + k, it.day);
            if (d.getTime() < todayMs) continue;
            n++;
            const amt = `${comma(Number(it.amount))}원`;
            add(
                `inst-${i}-${k}`,
                d,
                `${it.kind === "loan" ? "🏠" : "📦"} ${it.name} 납부${showAmt ? ` -${amt}` : ""}`,
                `${it.kind === "loan" ? "대출" : "할부"} ${k + 1}/${it.total}회차 · ${amt}`
            );
        }
    });

    feed.cards.forEach((c, i) => {
        for (let k = 0; k < 13; k++) {
            const d = mk(ty, tm + k, c.day);
            if (d.getTime() < todayMs) continue;
            add(`card-${i}-${ymd(d)}`, d, `💳 ${c.name} 결제일`, "카드 결제일이에요. 통장 잔액을 확인하세요.");
        }
    });

    const body =
        [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//chagok//ledger//KO",
            "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH",
            "X-WR-CALNAME:차곡 결제 일정",
            "X-WR-TIMEZONE:Asia/Seoul",
            "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
            "X-PUBLISHED-TTL:PT12H",
            ...lines,
            "END:VCALENDAR",
        ]
            .map(fold)
            .join("\r\n") + "\r\n";

    return new Response(body, {
        headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Cache-Control": "no-store",
            "Content-Disposition": 'inline; filename="chagok.ics"',
        },
    });
}