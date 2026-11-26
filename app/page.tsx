"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Session } from "@supabase/supabase-js";
import {
  ChartPie,
  ChevronLeft,
  ChevronRight,
  House,
  LogOut,
  Plus,
  ReceiptText,
  Settings,
  Wallet,
} from "lucide-react";
import {
  Cat,
  EMPTY_STATS,
  Tab,
  TX_COLUMNS,
  Tx,
  TxFilter,
  YM,
  computeStats,
  learnRule,
  pad,
  supabase,
} from "./lib";
import { Logo, card, gradient, inputCls, primaryBtn } from "./ui";
import { HomeView } from "./HomeView";
import { TxView } from "./TxView";
import { StatsView } from "./StatsView";
import { BudgetView } from "./BudgetView";
import { SettingsView } from "./SettingsView";
import { TxSheet } from "./TxSheet";

const APP_NAME = "차곡";
const TAGLINE = "차곡차곡 쌓이는 가계부";

const NAV = [
  { id: "home", label: "홈", icon: House },
  { id: "tx", label: "내역", icon: ReceiptText },
  { id: "stats", label: "통계", icon: ChartPie },
  { id: "budget", label: "예산", icon: Wallet },
  { id: "settings", label: "설정", icon: Settings },
] as const;

const TITLES: Record<Tab, string> = {
  home: "홈",
  tx: "내역",
  stats: "통계",
  budget: "예산",
  settings: "설정",
};

function MonthSwitch({
  ym,
  isCurrent,
  onMove,
}: {
  ym: YM;
  isCurrent: boolean;
  onMove: (d: number) => void;
}) {
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";
  return (
    <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
      <button className={btn} onClick={() => onMove(-1)} aria-label="이전 달">
        <ChevronLeft size={18} />
      </button>
      <span className="min-w-20 px-1 text-center text-sm font-semibold tabular-nums">
        {ym.y}.{pad(ym.m + 1)}
      </span>
      <button className={btn} disabled={isCurrent} onClick={() => onMove(1)} aria-label="다음 달">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [txs, setTxs] = useState<Tx[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [ym, setYm] = useState<YM | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [sheet, setSheet] = useState<{ tx: Tx | null } | null>(null);

  const uid = session?.user.id;
  const reqId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 현재 월은 브라우저에서 열린 뒤에 정함 (prerender 때 날짜가 굳는 것 방지)
  useEffect(() => {
    const d = new Date();
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  }, []);

  // 로그인 상태
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadCats = useCallback(async () => {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, color")
      .order("created_at", { ascending: true });
    if (error) {
      console.error("카테고리 오류:", error);
      return;
    }
    setCats((data ?? []) as Cat[]);
  }, []);

  const loadBudgets = useCallback(async () => {
    const { data, error } = await supabase.from("budgets").select("key, amount");
    if (error) {
      console.error("예산 오류:", error);
      return;
    }
    const r: Record<string, number> = {};
    for (const b of data ?? []) r[b.key as string] = Number(b.amount);
    setBudgets(r);
  }, []);

  useEffect(() => {
    if (!uid) return;
    loadCats();
    loadBudgets();
  }, [uid, loadCats, loadBudgets]);

  // 선택한 달의 거래 조회
  const load = useCallback(async () => {
    if (!ym) return;
    const id = ++reqId.current;
    const start = new Date(ym.y, ym.m, 1);
    const end = new Date(ym.y, ym.m + 1, 1);
    const { data, error } = await supabase
      .from("transactions")
      .select(TX_COLUMNS)
      .is("deleted_at", null)
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString())
      .order("occurred_at", { ascending: false });

    if (id !== reqId.current) return;
    if (error) {
      console.error("불러오기 오류:", error);
      return;
    }
    setTxs((data ?? []) as Tx[]);
  }, [ym]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    if (!uid || !ym) return;
    load();
  }, [uid, ym, load]);

  // 실시간 구독
  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel("tx-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => loadRef.current(), 300);
        }
      )
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [uid]);

  // 목록에서 카테고리 바로 변경 + 규칙 학습
  const changeCategory = async (t: Tx, value: string) => {
    const categoryId = value === "" ? null : value;
    setTxs((prev) => prev.map((x) => (x.id === t.id ? { ...x, category_id: categoryId } : x)));
    const { error } = await supabase
      .from("transactions")
      .update({ category_id: categoryId })
      .eq("id", t.id);
    if (error) {
      console.error("카테고리 변경 오류:", error);
      load();
      return;
    }
    if (categoryId) await learnRule(t.merchant, categoryId);
    load();
  };

  const catMap = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const stats = useMemo(() => (ym ? computeStats(txs, ym, catMap) : EMPTY_STATS), [txs, ym, catMap]);

  const moveMonth = (delta: number) =>
    setYm((prev) => {
      if (!prev) return prev;
      const d = new Date(prev.y, prev.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const goTx = (f: TxFilter) => {
    setTxFilter(f);
    setTab("tx");
  };

  // ── 로딩 ──
  if (!authReady || !ym) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-neutral-500">
        불러오는 중...
      </div>
    );
  }

  // ── 로그인 ──
  if (!session) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f6f7fb] p-5 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-400/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-fuchsia-400/30 blur-3xl" />
        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center gap-3">
            <Logo size={72} />
            <h1 className="text-3xl font-extrabold tracking-tight">{APP_NAME}</h1>
            <p className="text-sm text-neutral-500">{TAGLINE}</p>
          </div>
          <div className={`${card} space-y-3`}>
            <input
              className={inputCls}
              placeholder="이메일"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              className={inputCls}
              type="password"
              placeholder="비밀번호"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              className={`${primaryBtn} w-full`}
              style={{ backgroundImage: gradient }}
              onClick={async () => {
                const { error } = await supabase.auth.signInWithPassword({
                  email: email.trim(),
                  password,
                });
                setLoginError(error ? error.message : "");
              }}
            >
              로그인
            </button>
            {loginError && <p className="text-sm text-red-500">{loginError}</p>}
          </div>
        </div>
      </div>
    );
  }

  const userEmail = session.user.email ?? "";
  const openAdd = () => setSheet({ tx: null });
  const signOut = () => supabase.auth.signOut();

  return (
    <div className="min-h-dvh bg-[#f6f7fb] text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* 사이드바 (PC) */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-black/5 bg-white/70 p-5 backdrop-blur-xl lg:flex dark:border-white/10 dark:bg-neutral-900/60">
        <div className="mb-8 flex items-center gap-3 px-2">
          <Logo size={36} />
          <div>
            <p className="text-lg font-extrabold leading-tight tracking-tight">{APP_NAME}</p>
            <p className="text-[11px] text-neutral-500">{TAGLINE}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium transition ${
                tab === id
                  ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              }`}
            >
              <Icon size={20} />
              <span className="flex-1 text-left">{label}</span>
              {id === "tx" && stats.uncatCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  {stats.uncatCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <button
          onClick={openAdd}
          className={`${primaryBtn} mb-4 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25`}
          style={{ backgroundImage: gradient }}
        >
          <Plus size={20} /> 내역 추가
        </button>

        <div className="flex items-center gap-3 rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-800">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
            style={{ backgroundImage: gradient }}
          >
            {userEmail.slice(0, 1).toUpperCase()}
          </div>
          <p className="min-w-0 flex-1 truncate text-xs text-neutral-600 dark:text-neutral-300">
            {userEmail}
          </p>
          <button
            onClick={signOut}
            aria-label="로그아웃"
            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 hover:bg-white dark:hover:bg-neutral-700"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* 상단 바 */}
        <header className="sticky top-0 z-10 bg-[#f6f7fb]/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:bg-neutral-950/80">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 lg:px-8 lg:py-4">
            <div className="flex items-center gap-2 lg:hidden">
              <Logo size={30} />
              <span className="text-lg font-extrabold tracking-tight">{APP_NAME}</span>
            </div>
            <h1 className="hidden text-2xl font-extrabold tracking-tight lg:block">{TITLES[tab]}</h1>
            {tab !== "settings" && (
              <MonthSwitch ym={ym} isCurrent={stats.isCurrent} onMove={moveMonth} />
            )}
          </div>
        </header>

        <main className="mx-auto max-w-5xl p-4 pb-32 lg:px-8 lg:pb-12">
          <div key={tab}>
            {tab === "home" && (
              <HomeView
                ym={ym}
                stats={stats}
                txs={txs}
                cats={cats}
                catMap={catMap}
                budgets={budgets}
                onOpen={(t) => setSheet({ tx: t })}
                onCat={changeCategory}
                goTx={goTx}
                goBudget={() => setTab("budget")}
              />
            )}
            {tab === "tx" && (
              <TxView
                txs={txs}
                cats={cats}
                catMap={catMap}
                filter={txFilter}
                setFilter={setTxFilter}
                onOpen={(t) => setSheet({ tx: t })}
                onCat={changeCategory}
              />
            )}
            {tab === "stats" && <StatsView ym={ym} txs={txs} stats={stats} catMap={catMap} />}
            {tab === "budget" && (
              <BudgetView cats={cats} stats={stats} budgets={budgets} onSaved={loadBudgets} />
            )}
            {tab === "settings" && (
              <SettingsView
                email={userEmail}
                cats={cats}
                onCatsChanged={() => {
                  loadCats();
                  load();
                }}
                onSignOut={signOut}
              />
            )}
          </div>
        </main>
      </div>

      {/* 추가 버튼 (폰) */}
      <button
        onClick={openAdd}
        aria-label="내역 추가"
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl shadow-indigo-500/40 active:scale-95 lg:hidden"
        style={{ backgroundImage: gradient }}
      >
        <Plus size={26} />
      </button>

      {/* 하단 탭바 (폰) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-neutral-900/85">
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                tab === id ? "text-indigo-600 dark:text-indigo-300" : "text-neutral-400"
              }`}
            >
              <Icon size={22} strokeWidth={tab === id ? 2.4 : 2} />
              {label}
              {id === "tx" && stats.uncatCount > 0 && (
                <span className="absolute right-[28%] top-2.5 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>
          ))}
        </div>
      </nav>

      {sheet && (
        <TxSheet
          key={sheet.tx?.id ?? "new"}
          tx={sheet.tx}
          cats={cats}
          onClose={() => setSheet(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}