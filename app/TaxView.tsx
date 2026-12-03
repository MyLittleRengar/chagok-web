"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { Chip, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, cardLabel, fetchAll, supabase, won } from "./lib";
import { PayKind, useMeta } from "./meta";

type Params = {
    gross: number;
    rc: number;
    rd: number;
    rm: number;
    rr: number;
    rl: number;
    limit: number;
    extra: number;
    marginal: number;
    excl: string[];
};
type Row = {
    amount: number;
    category_id: string | null;
    tags: string[] | null;
    payment_method_id: string | null;
    card_name: string | null;
};

const DEF: Params = {
    gross: 0,
    rc: 15,
    rd: 30,
    rm: 40,
    rr: 40,
    rl: 30,
    limit: 0,
    extra: 1_000_000,
    marginal: 16.5,
    excl: [],
};

const ORDER = ["credit", "debit", "culture", "market", "transit"] as const;
type Key = (typeof ORDER)[number];
const NAMES: Record<Key, string> = {
    credit: "신용카드",
    debit: "체크카드·현금영수증",
    culture: "도서·공연",
    market: "전통시장",
    transit: "대중교통",
};
const money = (v: string) => (v === "" ? "" : Number(v).toLocaleString("ko-KR"));

function calc(p: Params, rows: Row[], kinds: Map<string, PayKind>) {
    const cultureOk = p.gross <= 70_000_000;
    const excl = new Set(p.excl);
    const b: Record<Key, number> = { credit: 0, debit: 0, culture: 0, market: 0, transit: 0 };
    let excluded = 0;
    let other = 0;
    const groups = new Map<string, { n: number; sum: number }>();

    for (const r of rows) {
        const amt = Number(r.amount);
        const tags = r.tags ?? [];
        if ((r.category_id && excl.has(r.category_id)) || tags.includes("공제제외")) {
            excluded += amt;
            continue;
        }
        const kind = r.payment_method_id ? kinds.get(r.payment_method_id) : undefined;
        if (!kind) {
            const k = r.card_name ?? "";
            const g = groups.get(k) ?? { n: 0, sum: 0 };
            g.n += 1;
            g.sum += amt;
            groups.set(k, g);
            continue;
        }
        if (kind === "other") {
            other += amt;
            continue;
        }
        if (tags.includes("대중교통")) b.transit += amt;
        else if (tags.includes("전통시장")) b.market += amt;
        else if (tags.includes("도서공연") && cultureOk) b.culture += amt;
        else if (kind === "credit") b.credit += amt;
        else b.debit += amt;
    }

    const T = Math.floor(p.gross * 0.25);
    let rest = T;
    const net: Record<Key, number> = { ...b };
    for (const k of ORDER) {
        const cut = Math.min(net[k], rest);
        rest -= cut;
        net[k] -= cut;
    }
    const rate: Record<Key, number> = { credit: p.rc, debit: p.rd, culture: p.rl, market: p.rm, transit: p.rr };
    const ded = {} as Record<Key, number>;
    for (const k of ORDER) ded[k] = (net[k] * rate[k]) / 100;

    const base =
        p.limit > 0 ? p.limit : p.gross <= 70_000_000 ? 3_000_000 : p.gross <= 120_000_000 ? 2_500_000 : 2_000_000;
    const all = ORDER.reduce((s, k) => s + ded[k], 0);
    const extraCap =
        Math.min(ded.market, p.extra) + Math.min(ded.transit, p.extra) + (cultureOk ? Math.min(ded.culture, p.extra) : 0);
    const extra = Math.min(Math.max(0, all - base), extraCap);
    const total = Math.round(Math.min(all, base) + extra);

    return {
        T,
        base,
        b,
        net,
        ded,
        rate,
        all,
        total,
        used: ORDER.reduce((s, k) => s + b[k], 0),
        excluded,
        other,
        taxSave: Math.round((total * p.marginal) / 100),
        cultureOk,
        groups: [...groups.entries()].map(([name, g]) => ({ name, ...g })).sort((x, y) => y.sum - x.sum),
    };
}

function Field({ label, value, onChange, suffix }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
    return (
        <div>
            <p className="mb-1 px-1 text-xs text-neutral-500">{label}</p>
            <div className="relative">
                <input
                    className={`${inputCls} ${suffix ? "pr-10" : ""}`}
                    inputMode="decimal"
                    value={value}
                    onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, "").slice(0, 12))}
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

function TaxSettings({
    year,
    params,
    cats,
    onClose,
    onSaved,
}: {
    year: number;
    params: Params;
    cats: Cat[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const [gross, setGross] = useState(params.gross ? String(params.gross) : "");
    const [excl, setExcl] = useState<string[]>(params.excl);
    const [more, setMore] = useState(false);
    const [f, setF] = useState({
        rc: String(params.rc),
        rd: String(params.rd),
        rm: String(params.rm),
        rr: String(params.rr),
        rl: String(params.rl),
        limit: String(params.limit),
        extra: String(params.extra),
        marginal: String(params.marginal),
    });
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
    const pct = (s: string) => Math.max(0, Math.min(100, Number(s) || 0));

    const save = async () => {
        setBusy(true);
        setErr("");
        const next: Params = {
            gross: Number(gross || 0),
            rc: pct(f.rc),
            rd: pct(f.rd),
            rm: pct(f.rm),
            rr: pct(f.rr),
            rl: pct(f.rl),
            limit: Number(f.limit || 0),
            extra: Number(f.extra || 0),
            marginal: pct(f.marginal),
            excl,
        };
        const { error } = await supabase.from("tax_settings").upsert({ year, params: next }, { onConflict: "user_id,year" });
        setBusy(false);
        if (error) return setErr(error.message);
        onSaved();
        onClose();
    };

    return (
        <Sheet title={`${year}년 기준 설정`} onClose={onClose}>
            <div className="space-y-4">
                <div>
                    <p className="mb-1 px-1 text-xs text-neutral-500">총급여 (연봉에서 비과세를 뺀 금액)</p>
                    <input
                        className={`${inputCls} text-xl font-bold tabular-nums`}
                        inputMode="numeric"
                        placeholder="예: 40,000,000"
                        value={money(gross)}
                        onChange={(e) => setGross(e.target.value.replace(/\D/g, "").slice(0, 11))}
                    />
                </div>

                <div>
                    <p className="mb-2 px-1 text-xs text-neutral-500">
                        공제에서 뺄 카테고리 (보험료·세금·관리비·통신비처럼 공제 대상이 아닌 지출)
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {cats.map((c) => (
                            <Chip
                                key={c.id}
                                active={excl.includes(c.id)}
                                onClick={() => setExcl((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                            >
                                {c.name}
                            </Chip>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-neutral-500">
                        내역에 #공제제외 태그를 붙이면 그 한 건만 뺄 수 있어요.
                    </p>
                </div>

                <button onClick={() => setMore((v) => !v)} className="text-sm font-medium text-indigo-600 dark:text-indigo-300">
                    {more ? "세부 기준 접기" : "세부 기준 보기 · 고치기"}
                </button>

                {more && (
                    <div className="space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                            신용 15%, 체크·현금 30%는 확인한 값이에요. 나머지 기본값은 확인하지 못한 값이니 홈택스와 맞춰 고쳐 주세요.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="신용카드 공제율" value={f.rc} onChange={set("rc")} suffix="%" />
                            <Field label="체크·현금 공제율" value={f.rd} onChange={set("rd")} suffix="%" />
                            <Field label="전통시장 공제율" value={f.rm} onChange={set("rm")} suffix="%" />
                            <Field label="대중교통 공제율" value={f.rr} onChange={set("rr")} suffix="%" />
                            <Field label="도서·공연 공제율" value={f.rl} onChange={set("rl")} suffix="%" />
                            <Field label="한계세율 (지방세 포함)" value={f.marginal} onChange={set("marginal")} suffix="%" />
                            <Field label="기본 한도 (0이면 자동)" value={f.limit} onChange={set("limit")} suffix="원" />
                            <Field label="추가 한도 (시장·교통·도서 각각)" value={f.extra} onChange={set("extra")} suffix="원" />
                        </div>
                        <p className="text-xs text-neutral-500">
                            기본 한도 자동값: 총급여 7천만 원 이하 300만 원, 1.2억 원 이하 250만 원, 초과 200만 원. 도서·공연은 총급여 7천만
                            원 이하일 때만 계산해요.
                        </p>
                    </div>
                )}

                {err && <p className="text-sm text-red-500">{err}</p>}
                <button onClick={save} disabled={busy} className={`${primaryBtn} w-full`} style={{ backgroundImage: gradient }}>
                    {busy ? "저장 중..." : "저장"}
                </button>
            </div>
        </Sheet>
    );
}

export function TaxView({ cats }: { cats: Cat[] }) {
    const { methods } = useMeta();
    const nowYear = useMemo(() => new Date().getFullYear(), []);
    const [year, setYear] = useState(nowYear);
    const [tick, setTick] = useState(0);
    const [edit, setEdit] = useState(false);
    const [pick, setPick] = useState<Record<string, string>>({});
    const [msg, setMsg] = useState("");
    const [loaded, setLoaded] = useState<{ year: number; params: Params; rows: Row[]; error: boolean } | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const [a, b] = await Promise.all([
                supabase.from("tax_settings").select("params").eq("year", year).maybeSingle(),
                fetchAll<Row>((f, t) =>
                    supabase
                        .from("transactions")
                        .select("amount, category_id, tags, payment_method_id, card_name")
                        .eq("type", "expense")
                        .is("deleted_at", null)
                        .gte("occurred_at", new Date(year, 0, 1).toISOString())
                        .lt("occurred_at", new Date(year + 1, 0, 1).toISOString())
                        .order("id")
                        .range(f, t)
                ),
            ]);
            if (!alive) return;
            setLoaded({
                year,
                params: { ...DEF, ...((a.data?.params as Partial<Params> | undefined) ?? {}) },
                rows: b.error ? [] : b.data,
                error: !!(a.error || b.error),
            });
        })();
        return () => {
            alive = false;
        };
    }, [year, tick]);

    const ready = loaded?.year === year;
    const kinds = useMemo(() => new Map(methods.map((m) => [m.id, m.kind])), [methods]);
    const r = useMemo(() => (ready && loaded ? calc(loaded.params, loaded.rows, kinds) : null), [ready, loaded, kinds]);
    const p = loaded?.params ?? DEF;

    const assign = async (name: string) => {
        const mid = pick[name];
        if (!mid) return;
        setMsg("");
        let q = supabase
            .from("transactions")
            .update({ payment_method_id: mid })
            .is("payment_method_id", null)
            .eq("type", "expense")
            .is("deleted_at", null)
            .gte("occurred_at", new Date(year, 0, 1).toISOString())
            .lt("occurred_at", new Date(year + 1, 0, 1).toISOString());
        q = name ? q.eq("card_name", name) : q.or("card_name.is.null,card_name.eq.");
        const { error } = await q;
        if (error) return setMsg(error.message);
        setTick((n) => n + 1);
    };

    const btn =
        "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

    return (
        <div className="fade-in space-y-4">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
                    <button className={btn} onClick={() => setYear(year - 1)} aria-label="이전 해">
                        <ChevronLeft size={18} />
                    </button>
                    <span className="min-w-16 text-center text-sm font-semibold tabular-nums">{year}년</span>
                    <button className={btn} disabled={year >= nowYear} onClick={() => setYear(year + 1)} aria-label="다음 해">
                        <ChevronRight size={18} />
                    </button>
                </div>
                <button
                    onClick={() => setEdit(true)}
                    className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold ring-1 ring-black/5 active:bg-neutral-100 dark:bg-neutral-900 dark:ring-white/10"
                >
                    <Settings2 size={15} /> 기준 설정
                </button>
            </div>

            {!ready || !r ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
            ) : loaded?.error ? (
                <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
                    불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
                </div>
            ) : p.gross <= 0 ? (
                <div className={`${card} py-12 text-center`}>
                    <p className="text-3xl">🧾</p>
                    <p className="mt-2 text-sm text-neutral-500">총급여를 입력하면 공제 문턱과 예상 공제액을 계산해요.</p>
                    <button
                        onClick={() => setEdit(true)}
                        className={`${primaryBtn} mx-auto mt-4 px-6`}
                        style={{ backgroundImage: gradient }}
                    >
                        총급여 입력하기
                    </button>
                </div>
            ) : (
                <>
                    <section className={card}>
                        <p className="text-xs text-neutral-500">공제 문턱 (총급여의 25%)</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums">
                            {won(r.used)}
                            <span className="ml-2 text-sm font-medium text-neutral-400">/ {won(r.T)}</span>
                        </p>
                        <div className="mt-3">
                            <ProgressBar value={r.used} max={Math.max(1, r.T)} color="#6366f1" />
                        </div>
                        <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
                            {r.used < r.T
                                ? `문턱까지 ${won(r.T - r.used)} 남았어요. 문턱을 채울 때까지는 혜택이 좋은 신용카드를 쓰고, 넘긴 뒤에는 공제율이 높은 체크카드·현금영수증이 유리해요.`
                                : r.total >= r.base
                                    ? "기본 공제 한도에 도달했어요. 더 쓰는 금액은 전통시장·대중교통·도서공연(추가 한도)만 공제에 도움이 돼요."
                                    : "문턱을 넘었어요. 이제부터는 체크카드·현금영수증(공제율 높음)이 신용카드보다 공제에 유리해요."}
                        </p>
                    </section>

                    <section className="grid grid-cols-2 gap-3">
                        <div className={card}>
                            <p className="text-xs text-neutral-500">예상 소득공제액</p>
                            <p className="mt-1 text-xl font-extrabold tabular-nums">{won(r.total)}</p>
                            <p className="mt-1 text-xs text-neutral-500">기본 한도 {won(r.base)}</p>
                        </div>
                        <div className={card}>
                            <p className="text-xs text-neutral-500">예상 절세액 (한계세율 {p.marginal}%)</p>
                            <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                                {won(r.taxSave)}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">참고용 추정이에요</p>
                        </div>
                    </section>

                    <section className={card}>
                        <h2 className="font-bold">결제수단별 계산</h2>
                        {r.used === 0 ? (
                            <p className="py-6 text-center text-sm text-neutral-500">공제 대상으로 집계된 지출이 없어요</p>
                        ) : (
                            <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
                                {ORDER.filter((k) => r.b[k] > 0).map((k) => (
                                    <li key={k} className="py-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">{NAMES[k]}</span>
                                            <span className="font-semibold tabular-nums">{won(Math.round(r.ded[k]))}</span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                                            사용 {won(r.b[k])} · 문턱 초과분 {won(r.net[k])} × {r.rate[k]}%
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <p className="mt-2 text-xs text-neutral-500">
                            내역에 #대중교통 #전통시장 #도서공연 태그를 붙이면 해당 항목으로 계산해요.
                            {!r.cultureOk && " 총급여가 7천만 원을 넘어 도서·공연은 제외돼요."}
                        </p>
                        {(r.excluded > 0 || r.other > 0) && (
                            <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                                {r.excluded > 0 && `제외한 지출 ${won(r.excluded)}`}
                                {r.excluded > 0 && r.other > 0 && " · "}
                                {r.other > 0 && `기타 결제수단(공제 제외) ${won(r.other)}`}
                            </p>
                        )}
                    </section>

                    {r.groups.length > 0 && (
                        <section className={card}>
                            <h2 className="font-bold">결제수단이 지정되지 않은 내역</h2>
                            <p className="mt-1 text-sm text-neutral-500">
                                앱별로 묶어 한 번에 지정해요. 은행 앱에는 이체·자동이체도 섞여 있으니, 카드 결제가 아닌 건은 먼저 내역에서
                                &lsquo;이체&rsquo;로 표시하세요.
                            </p>
                            {methods.length === 0 ? (
                                <p className="mt-3 text-sm text-amber-600 dark:text-amber-400">
                                    설정 → 결제수단에서 카드부터 등록해 주세요.
                                </p>
                            ) : (
                                <ul className="mt-3 space-y-3">
                                    {r.groups.map((g) => (
                                        <li key={g.name || "manual"} className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                                            <div className="flex items-center justify-between gap-2 text-sm">
                                                <span className="font-medium">{cardLabel(g.name || null)}</span>
                                                <span className="text-xs text-neutral-500 tabular-nums">
                                                    {g.n}건 · {won(g.sum)}
                                                </span>
                                            </div>
                                            <div className="mt-2 flex gap-2">
                                                <select
                                                    className={`${inputCls} h-10 flex-1 text-sm`}
                                                    value={pick[g.name] ?? ""}
                                                    onChange={(e) => setPick((v) => ({ ...v, [g.name]: e.target.value }))}
                                                >
                                                    <option value="">결제수단 선택</option>
                                                    {methods.map((m) => (
                                                        <option key={m.id} value={m.id}>
                                                            {m.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <button
                                                    onClick={() => assign(g.name)}
                                                    disabled={!pick[g.name]}
                                                    className="h-10 shrink-0 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-40"
                                                >
                                                    지정
                                                </button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {msg && <p className="mt-2 text-sm text-red-500">{msg}</p>}
                        </section>
                    )}

                    <p className="px-1 text-xs text-neutral-500">
                        계산 결과는 참고용이에요. 신용카드 15%·체크카드 30%·총급여 25% 문턱 외의 기준값은 해마다 바뀔 수 있어서, 최종
                        금액은 홈택스 연말정산 미리보기로 확인하세요.
                    </p>
                </>
            )}

            {edit && loaded && (
                <TaxSettings
                    key={year}
                    year={year}
                    params={p}
                    cats={cats}
                    onClose={() => setEdit(false)}
                    onSaved={() => setTick((n) => n + 1)}
                />
            )}
        </div>
    );
}