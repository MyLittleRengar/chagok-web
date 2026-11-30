"use client";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { card, gradient } from "./ui";
import { Cat, applyAlias, fetchAll, pad, supabase, won } from "./lib";
import { useAliases } from "./alias";

type Row = {
  merchant: string;
  amount: number;
  type: "expense" | "income" | "transfer";
  category_id: string | null;
  occurred_at: string;
};

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const MEDAL = ["🥇", "🥈", "🥉"];

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold text-white/75">{children}</p>;
}
function Title({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 text-2xl font-extrabold leading-snug sm:text-3xl">{children}</h3>;
}
function Big({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">{children}</p>;
}
function Small({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-sm text-white/80">{children}</p>;
}

export function WrappedView({ initialYear, catMap }: { initialYear: number; catMap: Map<string, Cat> }) {
  const aliases = useAliases();
  const nowYear = useMemo(() => new Date().getFullYear(), []);
  const [year, setYear] = useState(Math.min(initialYear, nowYear));
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState<{ year: number; rows: Row[]; error: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await fetchAll<Row>((f, t) =>
        supabase
          .from("transactions")
          .select("merchant, amount, type, category_id, occurred_at")
          .neq("type", "transfer")
          .is("deleted_at", null)
          .gte("occurred_at", new Date(year, 0, 1).toISOString())
          .lt("occurred_at", new Date(year + 1, 0, 1).toISOString())
          .order("occurred_at", { ascending: false })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setLoaded({ year, rows: res.error ? [] : res.data, error: !!res.error });
    })();
    return () => {
      alive = false;
    };
  }, [year]);

  const ready = loaded?.year === year;

  const m = useMemo(() => {
    if (!ready || !loaded) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    const lastDay = today < dec31 ? today : dec31;
    const elapsed = Math.max(1, Math.round((lastDay.getTime() - jan1.getTime()) / 86_400_000) + 1);

    let totalExp = 0;
    let totalInc = 0;
    let count = 0;
    const months = new Array<number>(12).fill(0);
    const dow = new Array<number>(7).fill(0);
    const cat = new Map<string, number>();
    const shops = new Map<string, { sum: number; n: number }>();
    const byDay = new Map<string, number>();
    let biggest: Row | null = null;

    for (const r of loaded.rows) {
      const amt = Number(r.amount);
      if (r.type === "income") {
        totalInc += amt;
        continue;
      }
      if (r.type !== "expense") continue;
      totalExp += amt;
      count++;
      const d = new Date(r.occurred_at);
      months[d.getMonth()] += amt;
      dow[d.getDay()] += amt;
      const ck = r.category_id ?? "none";
      cat.set(ck, (cat.get(ck) ?? 0) + amt);
      const name = applyAlias(r.merchant, aliases);
      if (name !== "확인 필요") {
        const v = shops.get(name) ?? { sum: 0, n: 0 };
        v.sum += amt;
        v.n += 1;
        shops.set(name, v);
      }
      const dk = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      byDay.set(dk, (byDay.get(dk) ?? 0) + amt);
      if (!biggest || amt > Number(biggest.amount)) biggest = r;
    }

    const lastM = year === now.getFullYear() ? now.getMonth() : 11;
    let best = 0;
    let least = -1;
    for (let i = 0; i <= lastM; i++) {
      if (months[i] > months[best]) best = i;
      if (months[i] > 0 && (least < 0 || months[i] < months[least])) least = i;
    }

    let busiest: { key: string; v: number } | null = null;
    for (const [k, v] of byDay) if (!busiest || v > busiest.v) busiest = { key: k, v };

    let noSpend = 0;
    let streak = 0;
    let longest = 0;
    for (let i = 0; i < elapsed; i++) {
      const d = new Date(year, 0, 1 + i);
      const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      if (byDay.has(k)) streak = 0;
      else {
        noSpend++;
        streak++;
        if (streak > longest) longest = streak;
      }
    }

    const cats = [...cat.entries()]
      .map(([k, v]) => ({ name: k === "none" ? "미분류" : (catMap.get(k)?.name ?? "기타"), sum: v }))
      .sort((a, b) => b.sum - a.sum)
      .slice(0, 3);
    const shopList = [...shops.entries()].map(([name, v]) => ({ name, ...v }));
    const bySum = [...shopList].sort((a, b) => b.sum - a.sum).slice(0, 5);
    const byCount = [...shopList].sort((a, b) => b.n - a.n || b.sum - a.sum).slice(0, 3);
    const topDow = dow.indexOf(Math.max(...dow));
    const rate = totalInc > 0 ? Math.round(((totalInc - totalExp) / totalInc) * 100) : null;

    return {
      empty: count === 0,
      totalExp,
      totalInc,
      count,
      avgDay: Math.round(totalExp / elapsed),
      months,
      best,
      least,
      cats,
      bySum,
      byCount,
      biggest: biggest as Row | null,
      busiest,
      noSpend,
      longest,
      topDow,
      rate,
    };
  }, [ready, loaded, year, aliases, catMap]);

  const slides: { key: string; node: ReactNode }[] = useMemo(() => {
    if (!m || m.empty) return [];
    const bd = m.biggest ? new Date(m.biggest.occurred_at) : null;
    const maxMonth = Math.max(...m.months, 1);
    const [by, bm, bdd] = m.busiest ? m.busiest.key.split("-").map(Number) : [0, 0, 0];
    return [
      {
        key: "intro",
        node: (
          <>
            <Eyebrow>{year}년 결산</Eyebrow>
            <Title>올해 차곡에 차곡차곡 쌓인 이야기를 볼까요?</Title>
            <Big>{won(m.totalExp)}</Big>
            <Small>
              {year}년에 쓴 돈이에요. 총 {m.count.toLocaleString("ko-KR")}번 결제했고, 하루 평균 {won(m.avgDay)}을 썼어요.
            </Small>
          </>
        ),
      },
      {
        key: "save",
        node: (
          <>
            <Eyebrow>수입과 저축</Eyebrow>
            <Title>
              {m.rate === null
                ? "수입 기록이 없어요"
                : m.rate >= 20
                  ? "알뜰하게 모았어요 👏"
                  : m.rate >= 0
                    ? "조금씩 모았어요 🌱"
                    : "수입보다 더 썼어요 😮"}
            </Title>
            <Big>{m.rate === null ? "-" : `${m.rate}%`}</Big>
            <Small>
              수입 {won(m.totalInc)} − 지출 {won(m.totalExp)}
              {m.rate !== null && ` = ${m.totalInc - m.totalExp >= 0 ? "" : "-"}${won(Math.abs(m.totalInc - m.totalExp))}`}
            </Small>
          </>
        ),
      },
      {
        key: "months",
        node: (
          <>
            <Eyebrow>월별 지출</Eyebrow>
            <Title>{m.best + 1}월에 가장 많이 썼어요</Title>
            <Small>
              {won(m.months[m.best])}
              {m.least >= 0 && m.least !== m.best && ` · 가장 적게 쓴 달은 ${m.least + 1}월(${won(m.months[m.least])})`}
            </Small>
            <div className="mt-6 flex h-32 items-end gap-1.5">
              {m.months.map((v, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className={`w-full rounded-md ${i === m.best ? "bg-white" : "bg-white/40"}`}
                    style={{ height: `${Math.max(3, (v / maxMonth) * 100)}%` }}
                  />
                  <span className="text-[10px] text-white/70">{i + 1}</span>
                </div>
              ))}
            </div>
          </>
        ),
      },
      {
        key: "cats",
        node: (
          <>
            <Eyebrow>카테고리 TOP 3</Eyebrow>
            <Title>가장 많이 쓴 곳은 {m.cats[0]?.name}이에요</Title>
            <ul className="mt-5 space-y-3">
              {m.cats.map((c, i) => (
                <li key={c.name} className="flex items-center gap-3 rounded-2xl bg-white/15 px-4 py-3">
                  <span className="text-2xl">{MEDAL[i]}</span>
                  <span className="flex-1 truncate font-semibold">{c.name}</span>
                  <span className="font-bold tabular-nums">{won(c.sum)}</span>
                </li>
              ))}
            </ul>
          </>
        ),
      },
      {
        key: "shops",
        node: (
          <>
            <Eyebrow>단골 가게</Eyebrow>
            <Title>{m.byCount[0] ? `${m.byCount[0].name}을(를) 가장 자주 갔어요` : "단골 가게가 아직 없어요"}</Title>
            {m.byCount[0] && (
              <Small>
                {m.byCount[0].n}번 결제했고 {won(m.byCount[0].sum)}을 썼어요
              </Small>
            )}
            <p className="mt-5 text-sm font-semibold text-white/75">가장 많이 쓴 곳</p>
            <ul className="mt-2 space-y-2">
              {m.bySum.map((s, i) => (
                <li key={s.name} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-white/70">{i + 1}</span>
                  <span className="flex-1 truncate font-medium">{s.name}</span>
                  <span className="font-bold tabular-nums">{won(s.sum)}</span>
                </li>
              ))}
            </ul>
          </>
        ),
      },
      {
        key: "big",
        node: (
          <>
            <Eyebrow>가장 큰 지출</Eyebrow>
            <Title>{m.biggest ? applyAlias(m.biggest.merchant, aliases) : "-"}</Title>
            <Big>{m.biggest ? won(Number(m.biggest.amount)) : "-"}</Big>
            <Small>
              {bd ? `${bd.getMonth() + 1}월 ${bd.getDate()}일에 결제했어요.` : ""}
              {m.busiest && ` 하루에 가장 많이 쓴 날은 ${bm}월 ${bdd}일(${won(m.busiest.v)})이에요.`}
              {by ? "" : ""}
            </Small>
          </>
        ),
      },
      {
        key: "nospend",
        node: (
          <>
            <Eyebrow>무지출 기록</Eyebrow>
            <Title>지출이 없던 날이 {m.noSpend}일이에요</Title>
            <Big>{m.longest}일</Big>
            <Small>
              가장 길게 이어간 무지출 기록이에요. 가장 지갑이 많이 열린 요일은 {DOW[m.topDow]}요일이었어요.
            </Small>
          </>
        ),
      },
      {
        key: "outro",
        node: (
          <>
            <Eyebrow>{year}년을 마무리하며</Eyebrow>
            <Title>수고했어요! 내년에도 차곡차곡 🎉</Title>
            <ul className="mt-5 space-y-2 text-sm">
              <li className="rounded-2xl bg-white/15 px-4 py-3">총 지출 {won(m.totalExp)}</li>
              <li className="rounded-2xl bg-white/15 px-4 py-3">
                가장 많이 쓴 달 {m.best + 1}월 · 가장 많이 쓴 카테고리 {m.cats[0]?.name}
              </li>
              <li className="rounded-2xl bg-white/15 px-4 py-3">
                무지출 {m.noSpend}일 · 최장 연속 {m.longest}일
              </li>
            </ul>
          </>
        ),
      },
    ];
  }, [m, year, aliases]);

  const cur = Math.min(idx, Math.max(0, slides.length - 1));
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-center">
        <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <button
            className={btn}
            onClick={() => {
              setYear(year - 1);
              setIdx(0);
            }}
            aria-label="이전 해"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-16 text-center text-sm font-semibold tabular-nums">{year}년</span>
          <button
            className={btn}
            disabled={year >= nowYear}
            onClick={() => {
              setYear(year + 1);
              setIdx(0);
            }}
            aria-label="다음 해"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {!ready ? (
        <div className={`${card} py-16 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : loaded?.error ? (
        <div className={`${card} py-16 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : !m || m.empty ? (
        <div className={`${card} py-16 text-center text-neutral-500`}>
          <p className="text-3xl">🗓️</p>
          <p className="mt-2 text-sm">{year}년에는 지출 기록이 없어요</p>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl">
          <div
            className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-indigo-500/25 sm:p-10"
            style={{ backgroundImage: gradient, minHeight: "26rem" }}
          >
            <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            <div key={`${year}-${cur}`} className="fade-in relative flex min-h-[22rem] flex-col justify-center">
              {slides[cur]?.node}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <button
              onClick={() => setIdx(Math.max(0, cur - 1))}
              disabled={cur === 0}
              className="h-11 rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-black/5 disabled:opacity-30 dark:bg-neutral-900 dark:ring-white/10"
            >
              이전
            </button>
            <div className="flex gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  onClick={() => setIdx(i)}
                  aria-label={`${i + 1}번째 장`}
                  className={`h-2 rounded-full transition-all ${
                    i === cur ? "w-6 bg-indigo-600" : "w-2 bg-neutral-300 dark:bg-neutral-700"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={() => setIdx(Math.min(slides.length - 1, cur + 1))}
              disabled={cur === slides.length - 1}
              className="h-11 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white disabled:opacity-30"
            >
              다음
            </button>
          </div>
        </div>
      )}
    </div>
  );
}