"use client";
import { Fragment, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ProgressBar, card } from "./ui";
import { ChartTip } from "./ChartTip";
import { Stats, Tx, YM, emojiOf, pad, won } from "./lib";
import { rangeText, useStartDay } from "./period";

type MonthRow = { label: string; expense: number; income: number };

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const BANDS = ["0–4시", "4–8시", "8–12시", "12–16시", "16–20시", "20–24시"];

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function buildReport(o: {
  title: string;
  range: string;
  expense: number;
  income: number;
  rate: number | null;
  cats: { name: string; color: string; sum: number }[];
}): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const F = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  const n = (v: number) => `${v.toLocaleString("ko-KR")}원`;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#6366f1");
  bg.addColorStop(1, "#d946ef");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  ctx.font = `800 52px ${F}`;
  ctx.fillText("차곡", 80, 120);
  ctx.font = `500 36px ${F}`;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillText(`${o.title} 리포트`, 80, 176);
  if (o.range) {
    ctx.font = `400 28px ${F}`;
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(o.range, 80, 220);
  }

  ctx.fillStyle = "#fff";
  rr(ctx, 60, 260, 960, 1030, 48);
  ctx.fill();

  ctx.fillStyle = "#6b7280";
  ctx.font = `500 32px ${F}`;
  ctx.fillText("총 지출", 110, 350);
  ctx.fillStyle = "#111827";
  ctx.font = `800 84px ${F}`;
  ctx.fillText(n(o.expense), 110, 450);
  ctx.fillStyle = "#4b5563";
  ctx.font = `500 34px ${F}`;
  ctx.fillText(`수입 +${n(o.income)}` + (o.rate !== null ? `  ·  저축률 ${o.rate}%` : ""), 110, 520);

  ctx.fillStyle = "#eef0f6";
  ctx.fillRect(110, 566, 860, 3);
  ctx.fillStyle = "#111827";
  ctx.font = `700 38px ${F}`;
  ctx.fillText("카테고리별 지출", 110, 640);

  const top = o.cats.slice(0, 5);
  if (top.length === 0) {
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 32px ${F}`;
    ctx.fillText("이 기간의 지출이 없어요", 110, 720);
  }
  const maxV = top[0]?.sum || 1;
  top.forEach((c, i) => {
    const y = 700 + i * 108;
    ctx.fillStyle = "#111827";
    ctx.font = `600 34px ${F}`;
    ctx.textAlign = "left";
    ctx.fillText(`${c.name === "미분류" ? "🏷️" : emojiOf(c.name)} ${c.name}`, 110, y + 34);
    ctx.textAlign = "right";
    ctx.fillText(n(c.sum), 970, y + 34);
    ctx.textAlign = "left";
    ctx.fillStyle = "#eef0f6";
    rr(ctx, 110, y + 52, 860, 18, 9);
    ctx.fill();
    ctx.fillStyle = c.color;
    rr(ctx, 110, y + 52, Math.max(18, (860 * c.sum) / maxV), 18, 9);
    ctx.fill();
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `500 28px ${F}`;
  ctx.fillText("차곡차곡 쌓이는 가계부", W / 2, 1330);

  return new Promise((res) => cv.toBlob((b) => res(b), "image/png"));
}

export function MoreStats({
  ym,
  txs,
  stats,
  budgets,
  months,
}: {
  ym: YM;
  txs: Tx[];
  stats: Stats;
  budgets: Record<string, number>;
  months: MonthRow[];
}) {
  const s = useStartDay();
  const [busy, setBusy] = useState(false);
  const total = budgets["total"] ?? 0;

  // 예산 페이스
  const pace = useMemo(() => {
    let cum = 0;
    return stats.daily.map((d, i) => {
      cum += d.amount;
      const future = stats.isCurrent && i >= stats.todayDay;
      return {
        idx: i,
        day: d.day,
        spent: future ? null : cum,
        ideal: total > 0 ? Math.round((total * (i + 1)) / stats.daysInMonth) : 0,
      };
    });
  }, [stats, total]);
  const nowRow = pace[Math.max(0, stats.todayDay - 1)];
  const paceDiff = nowRow && nowRow.spent !== null ? nowRow.spent - nowRow.ideal : 0;

  // 저축률
  const sav = months.map((m) => ({
    label: m.label,
    income: m.income,
    expense: m.expense,
    saved: m.income - m.expense,
    rate: m.income > 0 ? Math.round(((m.income - m.expense) / m.income) * 100) : null,
  }));
  const cur = sav[sav.length - 1];

  // 고정비 vs 변동비
  const fv = useMemo(() => {
    let fixed = 0;
    let variable = 0;
    for (const t of txs) {
      if (t.type !== "expense") continue;
      if ((t.tags ?? []).includes("반복")) fixed += t.amount;
      else variable += t.amount;
    }
    return { fixed, variable, sum: fixed + variable };
  }, [txs]);

  // 시간대별 히트맵
  const heat = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array<number>(6).fill(0));
    for (const t of txs) {
      if (t.type !== "expense") continue;
      const d = new Date(t.occurred_at);
      g[d.getDay()][Math.floor(d.getHours() / 4)] += t.amount;
    }
    let max = 0;
    let mi = 0;
    let mj = 0;
    g.forEach((row, i) =>
      row.forEach((v, j) => {
        if (v > max) {
          max = v;
          mi = i;
          mj = j;
        }
      })
    );
    return { g, max, mi, mj };
  }, [txs]);

  // 태그별 통계
  const tagStats = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    for (const t of txs) {
      if (t.type !== "expense") continue;
      for (const g of t.tags ?? []) {
        const v = m.get(g) ?? { sum: 0, n: 0 };
        v.sum += t.amount;
        v.n += 1;
        m.set(g, v);
      }
    }
    return [...m.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.sum - a.sum)
      .slice(0, 8);
  }, [txs]);

  const report = async () => {
    setBusy(true);
    try {
      const blob = await buildReport({
        title: `${ym.y}년 ${ym.m + 1}월`,
        range: rangeText(ym, s),
        expense: stats.expense,
        income: stats.income,
        rate: cur.rate,
        cats: stats.byCategory,
      });
      if (!blob) return;
      const file = new File([blob], `차곡_${ym.y}${pad(ym.m + 1)}.png`, { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "차곡 월간 리포트" });
        } catch {
          /* 공유를 취소한 경우 */
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {total > 0 && (
        <section className={card}>
          <h2 className="font-bold">예산 페이스</h2>
          <div className="mt-3 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={pace}>
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#9ca3af", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis hide domain={[0, (max: number) => Math.max(max, total) * 1.08]} />
                <Tooltip
                  content={
                    <ChartTip
                      names={{ spent: "누적 지출", ideal: "권장 페이스" }}
                      title={(_l, row) => `${Number(row?.idx ?? 0) + 1}일째`}
                    />
                  }
                />
                <ReferenceLine y={total} stroke="#ef4444" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="ideal" stroke="#9ca3af" strokeDasharray="5 5" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="spent" stroke="#6366f1" dot={false} strokeWidth={3} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-indigo-500" />누적 지출</span>
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-neutral-400" />권장 페이스</span>
            <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-red-500" />월 예산</span>
          </div>
          {stats.isCurrent && (
            <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
              {paceDiff > 0
                ? `권장 페이스보다 ${won(paceDiff)} 빠르게 쓰고 있어요`
                : paceDiff < 0
                  ? `권장 페이스보다 ${won(-paceDiff)} 여유가 있어요`
                  : "권장 페이스와 같아요"}
            </p>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="font-bold">저축률</h2>
        {cur.rate === null ? (
          <p className="mt-3 text-sm text-neutral-500">이번 기간에 수입 기록이 없어서 계산할 수 없어요</p>
        ) : (
          <p className="mt-3 text-3xl font-extrabold tabular-nums">
            {cur.rate}%
            <span className="ml-2 text-sm font-medium text-neutral-500">
              {cur.saved >= 0 ? `${won(cur.saved)} 저축` : `수입보다 ${won(-cur.saved)} 더 썼어요`}
            </span>
          </p>
        )}
        <ul className="mt-4 space-y-3">
          {sav.map((m) => (
            <li key={m.label} className="flex items-center gap-3 text-sm">
              <span className="w-10 shrink-0 text-neutral-500">{m.label}</span>
              <div className="min-w-0 flex-1">
                <ProgressBar value={Math.max(0, m.rate ?? 0)} max={100} color="#22c55e" />
              </div>
              <span
                className={`w-16 shrink-0 text-right font-semibold tabular-nums ${
                  m.rate !== null && m.rate < 0 ? "text-red-500" : ""
                }`}
              >
                {m.rate === null ? "-" : `${m.rate}%`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-bold">고정비 vs 변동비</h2>
        {fv.sum === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">이번 기간 지출이 없어요</p>
        ) : (
          <>
            <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
              <div className="h-full bg-indigo-500" style={{ width: `${(fv.fixed / fv.sum) * 100}%` }} />
              <div className="h-full bg-sky-300" style={{ width: `${(fv.variable / fv.sum) * 100}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <i className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-500" />고정비
                </p>
                <p className="font-bold tabular-nums">{won(fv.fixed)}</p>
                <p className="text-xs text-neutral-500">{Math.round((fv.fixed / fv.sum) * 100)}%</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <i className="inline-block h-2.5 w-2.5 rounded-full bg-sky-300" />변동비
                </p>
                <p className="font-bold tabular-nums">{won(fv.variable)}</p>
                <p className="text-xs text-neutral-500">{Math.round((fv.variable / fv.sum) * 100)}%</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-neutral-500">
              반복 지출로 등록되어 `#반복` 태그가 붙은 내역을 고정비로 계산해요.
            </p>
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="font-bold">시간대별 지출</h2>
        {heat.max === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">이번 기간 지출이 없어요</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-[auto_repeat(6,minmax(0,1fr))] gap-1 text-center text-[11px]">
              <div />
              {BANDS.map((b) => (
                <div key={b} className="py-1 text-neutral-400">
                  {b.replace("시", "")}
                </div>
              ))}
              {DAYS.map((dn, i) => (
                <Fragment key={dn}>
                  <div className="flex items-center pr-2 text-neutral-400">{dn}</div>
                  {heat.g[i].map((v, j) => (
                    <div
                      key={j}
                      title={`${dn}요일 ${BANDS[j]} ${won(v)}`}
                      className="aspect-square rounded-lg"
                      style={{
                        background:
                          v > 0 ? `rgba(99,102,241,${0.12 + 0.8 * (v / heat.max)})` : "rgba(128,128,128,0.10)",
                      }}
                    />
                  ))}
                </Fragment>
              ))}
            </div>
            <p className="mt-3 text-sm">
              가장 많이 쓰는 때는 <b>{DAYS[heat.mi]}요일 {BANDS[heat.mj]}</b>예요 ({won(heat.max)})
            </p>
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="font-bold">태그별 지출</h2>
        {tagStats.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">태그를 붙인 지출이 없어요</p>
        ) : (
          <ul className="mt-3 space-y-3.5">
            {tagStats.map((t) => (
              <li key={t.name}>
                <div className="mb-1.5 flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate font-medium text-indigo-600 dark:text-indigo-300">#{t.name}</span>
                  <span className="text-xs text-neutral-500">{t.n}건</span>
                  <span className="w-24 text-right font-semibold tabular-nums">{won(t.sum)}</span>
                </div>
                <ProgressBar value={t.sum} max={tagStats[0].sum} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="font-bold">월간 리포트 이미지</h2>
        <p className="mt-1 text-sm text-neutral-500">
          이번 기간 요약을 한 장의 이미지로 만들어요. 폰에서는 바로 공유하고, PC에서는 파일로 저장돼요.
        </p>
        <button
          onClick={report}
          disabled={busy}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          <Download size={18} /> {busy ? "만드는 중..." : "리포트 이미지 만들기"}
        </button>
      </section>
    </>
  );
}