"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Plus, RefreshCw } from "lucide-react";
import { Badge, card, gradient } from "./ui";
import { ChartTip } from "./ChartTip";
import { fetchAll, supabase, won } from "./lib";
import { toDateStr } from "./range";
import { Account, KINDS, Snap, kindInfo, netAt } from "./assets";
import { AccountForm, BulkUpdate } from "./AccountSheets";
import { EmergencyCard } from "./EmergencyCard";

type Data = { accounts: Account[]; snaps: Snap[]; error: boolean };

export function AssetsView() {
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<{ acc: Account | null } | null>(null);
  const [bulk, setBulk] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const a = await supabase
        .from("accounts")
        .select("id, name, kind, balance, emoji")
        .order("created_at", { ascending: true });
      const s = await fetchAll<Snap>((f, t) =>
        supabase
          .from("account_snapshots")
          .select("account_id, snap_date, balance")
          .order("snap_date", { ascending: true })
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      setData({
        accounts: a.error ? [] : (a.data ?? []).map((r) => ({ ...(r as Account), balance: Number(r.balance) })),
        snaps: s.error ? [] : s.data.map((x) => ({ ...x, balance: Number(x.balance) })),
        error: !!(a.error || s.error),
      });
    })();
    return () => {
      alive = false;
    };
  }, [tick]);

  const calc = useMemo(() => {
    if (!data) return null;
    const byAcc = new Map<string, Snap[]>();
    for (const s of data.snaps) {
      const arr = byAcc.get(s.account_id);
      if (arr) arr.push(s);
      else byAcc.set(s.account_id, [s]);
    }

    const assets = data.accounts
      .filter((a) => !kindInfo(a.kind).liability)
      .sort((x, y) => y.balance - x.balance);
    const debts = data.accounts
      .filter((a) => kindInfo(a.kind).liability)
      .sort((x, y) => y.balance - x.balance);
    const aSum = assets.reduce((s, a) => s + a.balance, 0);
    const dSum = debts.reduce((s, a) => s + a.balance, 0);

    // 최근 12개월의 월말 + 오늘
    const now = new Date();
    const rows: { label: string; net: number; assets: number; debts: number }[] = [];
    for (let i = 11; i >= 1; i--) {
      const last = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const r = netAt(data.accounts, byAcc, toDateStr(last));
      rows.push({ label: `${last.getMonth() + 1}월`, net: r.net, assets: r.assets, debts: r.debts });
    }
    rows.push({ label: "오늘", net: aSum - dSum, assets: aSum, debts: dSum });
    const first = rows.findIndex((r) => r.assets > 0 || r.debts > 0);
    const trend = first < 0 ? [] : rows.slice(first);
    const prev = trend.length >= 2 ? trend[trend.length - 2] : null;

    const byKind = KINDS.filter((k) => !k.liability)
      .map((k) => ({ ...k, sum: assets.filter((a) => a.kind === k.id).reduce((s, a) => s + a.balance, 0) }))
      .filter((k) => k.sum > 0);

    return { byAcc, assets, debts, aSum, dSum, net: aSum - dSum, trend, prev, byKind };
  }, [data]);

  const row = (a: Account) => {
    const k = kindInfo(a.kind);
    return (
      <li key={a.id}>
        <button onClick={() => setForm({ acc: a })} className="flex w-full items-center gap-3 py-3 text-left">
          <Badge emoji={a.emoji} color={k.color} size={42} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{a.name}</p>
            <p className="text-xs text-neutral-500">{k.label}</p>
          </div>
          <p className={`shrink-0 font-semibold tabular-nums ${k.liability ? "text-orange-600 dark:text-orange-400" : ""}`}>
            {k.liability ? "-" : ""}
            {won(a.balance)}
          </p>
        </button>
      </li>
    );
  };

  const delta = calc?.prev && calc.prev.assets + calc.prev.debts > 0 ? calc.net - calc.prev.net : null;

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">계좌, 현금, 카드값, 대출을 기록해 순자산을 한눈에 봐요.</p>
        <div className="flex shrink-0 gap-2">
          {calc && data && data.accounts.length > 0 && (
            <button
              onClick={() => setBulk(true)}
              aria-label="잔액 한번에 갱신"
              className="flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-black/5 active:bg-neutral-100 dark:bg-neutral-900 dark:ring-white/10"
            >
              <RefreshCw size={15} /> 일괄 갱신
            </button>
          )}
          <button
            onClick={() => setForm({ acc: null })}
            className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
            style={{ backgroundImage: gradient }}
          >
            <Plus size={16} /> 계정 추가
          </button>
        </div>
      </div>

      {data === null || !calc ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : data.error ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>
          불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.
        </div>
      ) : data.accounts.length === 0 ? (
        <div className={`${card} py-14 text-center text-neutral-500`}>
          <p className="text-3xl">🏦</p>
          <p className="mt-2 text-sm">등록한 계정이 없어요. 통장이나 현금부터 추가해 보세요.</p>
        </div>
      ) : (
        <>
          <section
            className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-indigo-500/25"
            style={{ backgroundImage: gradient }}
          >
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <p className="relative text-sm text-white/80">순자산</p>
            <p className="relative mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{won(calc.net)}</p>
            {delta !== null && (
              <p className="relative mt-1 text-sm text-white/85">
                지난달 말보다 {won(Math.abs(delta))} {delta >= 0 ? "늘었어요" : "줄었어요"}
              </p>
            )}
            <div className="relative mt-4 flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-white/20 px-3 py-1.5">자산 {won(calc.aSum)}</span>
              <span className="rounded-full bg-white/20 px-3 py-1.5">부채 {won(calc.dSum)}</span>
            </div>
          </section>
          <EmergencyCard version={tick} />

          <section className={card}>
            <h2 className="font-bold">순자산 추이</h2>
            {calc.trend.length < 2 ? (
              <p className="py-10 text-center text-sm text-neutral-500">
                잔액을 갱신할 때마다 기록이 쌓여서, 달이 지나면 추이가 그려져요.
              </p>
            ) : (
              <>
                <div className="mt-3 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={calc.trend}>
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#9ca3af", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        interval={calc.trend.length > 7 ? 1 : 0}
                      />
                      <YAxis hide domain={["auto", "auto"]} />
                      <Tooltip
                        content={
                          <ChartTip
                            names={{ net: "순자산", assets: "자산", debts: "부채" }}
                            title={(l) => String(l ?? "")}
                          />
                        }
                      />
                      <Line type="monotone" dataKey="assets" stroke="#9ca3af" strokeDasharray="5 5" dot={false} strokeWidth={1.5} />
                      <Line type="monotone" dataKey="debts" stroke="#f97316" strokeDasharray="5 5" dot={false} strokeWidth={1.5} />
                      <Line type="monotone" dataKey="net" stroke="#6366f1" strokeWidth={3} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                  <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 bg-indigo-500" />순자산</span>
                  <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dashed border-neutral-400" />자산</span>
                  <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-4 border-t-2 border-dashed border-orange-500" />부채</span>
                </div>
              </>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <section className={card}>
              <h2 className="font-bold">자산 구성</h2>
              {calc.byKind.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-500">자산이 없어요</p>
              ) : (
                <>
                  <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                    {calc.byKind.map((k) => (
                      <div
                        key={k.id}
                        title={`${k.label} ${won(k.sum)}`}
                        className="h-full"
                        style={{ width: `${(k.sum / calc.aSum) * 100}%`, background: k.color }}
                      />
                    ))}
                  </div>
                  <ul className="mt-3 space-y-2">
                    {calc.byKind.map((k) => (
                      <li key={k.id} className="flex items-center gap-2 text-sm">
                        <i className="inline-block h-3 w-3 rounded-full" style={{ background: k.color }} />
                        <span className="flex-1">{k.label}</span>
                        <span className="text-xs text-neutral-500">{Math.round((k.sum / calc.aSum) * 100)}%</span>
                        <span className="w-28 text-right font-semibold tabular-nums">{won(k.sum)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <div className="space-y-4">
              <section className={card}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">자산</h2>
                  <span className="text-sm font-semibold tabular-nums">{won(calc.aSum)}</span>
                </div>
                {calc.assets.length === 0 ? (
                  <p className="py-6 text-center text-sm text-neutral-500">등록한 자산이 없어요</p>
                ) : (
                  <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">{calc.assets.map(row)}</ul>
                )}
              </section>
              <section className={card}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">부채</h2>
                  <span className="text-sm font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                    {won(calc.dSum)}
                  </span>
                </div>
                {calc.debts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-neutral-500">등록한 부채가 없어요</p>
                ) : (
                  <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">{calc.debts.map(row)}</ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      {form && calc && (
        <AccountForm
          key={form.acc?.id ?? "new"}
          acc={form.acc}
          snaps={form.acc ? (calc.byAcc.get(form.acc.id) ?? []) : []}
          onClose={() => setForm(null)}
          onSaved={reload}
        />
      )}
      {bulk && data && <BulkUpdate accounts={data.accounts} onClose={() => setBulk(false)} onSaved={reload} />}
    </div>
  );
}