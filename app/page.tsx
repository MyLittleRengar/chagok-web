"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Session } from "@supabase/supabase-js";
import {
  CalendarCheck,
  ChartPie,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  House,
  LogOut,
  Plus,
  ReceiptText,
  Settings,
  WifiOff,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Landmark,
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
  setMask,
  supabase,
  Alias,
  fetchAll,
  setEmojiMap, won,
} from "./lib";
import {
  StartDayContext,
  cacheStartDay,
  cachedStartDay,
  clampDay,
  currentYM,
  periodEnd,
  periodStart,
  rangeText,
  shiftYM,
  periodOf
} from "./period";
import { clearCache, isNetworkError, readCache, saveCache } from "./cache";
import {
  applyTheme,
  getIdleMinutes,
  getMaskPref,
  getThemePref,
  lastActive,
  saveMaskPref,
  touchActive,
  getSidebarCollapsed,
  saveSidebarCollapsed,
  setThemePref
} from "./prefs";
import { Logo, card, gradient, inputCls, primaryBtn } from "./ui";
import { HomeView } from "./HomeView";
import { TxView } from "./TxView";
import { StatsView } from "./StatsView";
import { PlanView } from "./PlanView";
import { InsightCard } from "./InsightCard";
import { SettingsView } from "./SettingsView";
import { PrefsSection } from "./PrefsSection";
import { PeriodSection } from "./PeriodSection";
import { PasswordSection } from "./PasswordSection";
import { TrashSection } from "./TrashSection";
import { AccountSection } from "./AccountSection";
import { Toast, ToastData } from "./Toast";
import { TxSheet } from "./TxSheet";
import { AliasContext } from "./alias";
import { AliasSection } from "./AliasSection";
import { DetailContext, DetailTarget } from "./detail";
import { DetailSheet } from "./DetailSheet";
import { Override, SpentSnap, computeBudgets, periodKey } from "./budget";
import { HomeCardsSection } from "./HomeCardsSection";
import { ShortcutsCard, ShortcutsSheet } from "./ShortcutsSheet";
import { HomeLayout, defaultLayout, loadLayout, saveLayout } from "./homecards";
import { MfaGate } from "./MfaGate";
import { MfaSection } from "./MfaSection";
import { CleanupView } from "./CleanupView";
import { Command, CommandPalette } from "./CommandPalette";
import { TagManager } from "./TagManager";
import { AccentSection } from "./AccentSection";
import { Custom, DateRange, RangeMode, buildRange, computeRangeStats, shiftAnchor, shiftCustom } from "./range";
import { RangeBar, RangeSel, RangeSheet } from "./RangeBar";
import { SessionsSection } from "./SessionsSection";
import { ActivitySection } from "./ActivitySection";
import { AssetsView } from "./AssetsView";
import { installErrorCapture } from "./errors";
import { BackupSection } from "./BackupSection";
import { ErrorSection } from "./ErrorSection";
import { ClosedBar } from "./ClosedBar";
import { RulePack } from "./RulePack";
import { MetaContext, Member, PayMethod } from "./meta";
import { PaymentMethods } from "./PaymentMethods";
import { MembersSection } from "./MembersSection";
import { CalendarSync } from "./CalendarSync";
import { NotifySection } from "./NotifySection";

const NO_TXS: Tx[] = [];
const APP_NAME = "차곡";
const TAGLINE = "차곡차곡 쌓이는 가계부";

const NAV = [
  { id: "home", label: "홈", icon: House },
  { id: "tx", label: "내역", icon: ReceiptText },
  { id: "stats", label: "통계", icon: ChartPie },
  { id: "budget", label: "계획", icon: CalendarCheck },
  { id: "assets", label: "자산", icon: Landmark },
  { id: "settings", label: "설정", icon: Settings },
] as const;

const TITLES: Record<Tab, string> = {
  home: "홈",
  tx: "내역",
  stats: "통계",
  budget: "계획",
  assets: "자산",
  settings: "설정",
};

// 탭마다 내용 폭을 다르게 함 (대시보드는 넓게, 목록·폼은 읽기 좋은 폭으로)
const WIDTH: Record<Tab, string> = {
  home: "max-w-[1600px]",
  tx: "max-w-5xl",
  stats: "max-w-6xl",
  budget: "max-w-5xl",
  assets: "max-w-5xl",
  settings: "max-w-[1600px]",
};

function MonthSwitch({
  ym,
  sub,
  isCurrent,
  onMove,
}: {
  ym: YM;
  sub: string;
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
      <span className={`px-1 text-center leading-tight ${sub ? "min-w-24" : "min-w-20"}`}>
        <span className="block text-sm font-semibold tabular-nums">
          {ym.y}.{pad(ym.m + 1)}
        </span>
        {sub && <span className="block text-[10px] text-neutral-500">{sub}</span>}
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
  const [aliases, setAliases] = useState<Alias[]>([]);
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const [homeLayout, setHomeLayout] = useState<HomeLayout>(defaultLayout);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mfa, setMfa] = useState<"checking" | "ok" | "need">("checking");
  const [methods, setMethods] = useState<PayMethod[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [rangeMode, setRangeMode] = useState<RangeMode>("month");
  const [anchorMs, setAnchorMs] = useState<number | null>(null);
  const [custom, setCustom] = useState<Custom | null>(null);
  const [rangeLoaded, setRangeLoaded] = useState<{ key: string; rows: Tx[] } | null>(null);
  const [rangeSheet, setRangeSheet] = useState(false);
  const rangeReq = useRef(0);
  const rangeReload = useRef<() => void>(() => { });
  const [txPane, setTxPane] = useState<"list" | "cleanup">("list");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sbCollapsed, setSbCollapsed] = useState(false);
  const [ovr, setOvr] = useState<Override[]>([]);
  const [carryOn, setCarryOn] = useState(false);
  const [prevSpent, setPrevSpent] = useState<{ key: string; snap: SpentSnap } | null>(null);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [ym, setYm] = useState<YM | null>(null);
  const [startDay, setStartDay] = useState(1);
  const [maskOn, setMaskOn] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [sheet, setSheet] = useState<{ tx: Tx | null } | null>(null);
  const [offline, setOffline] = useState(false);
  const [idleMin, setIdleMin] = useState(0);
  const [toast, setToast] = useState<ToastData | null>(null);

  const uid = session?.user.id;
  const reqId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSeq = useRef(0);
  const startDayRef = useRef(1);

  useEffect(() => {
    startDayRef.current = startDay;
  }, [startDay]);

  const showToast = useCallback((msg: string, undo?: () => void) => {
    toastSeq.current += 1;
    setToast({ id: toastSeq.current, msg, undo });
  }, []);

  // 마감한 기간의 내역을 바꾸려 하면 한 번 더 확인
  const checkClosed = (dates: string[]) => {
    if (closed.size === 0) return true;
    const hit = dates.some((d) => closed.has(periodKey(periodOf(new Date(d), startDayRef.current))));
    return !hit || window.confirm("마감한 기간의 내역이에요. 그래도 변경할까요?");
  };

  const datesOf = async (ids: string[]): Promise<string[]> => {
    if (closed.size === 0) return [];
    const { data } = await supabase.from("transactions").select("occurred_at").in("id", ids);
    return (data ?? []).map((r) => r.occurred_at as string);
  };

  const toggleClosed = async (): Promise<string | null> => {
    if (!ym) return null;
    const key = periodKey(ym);
    const res = closed.has(key)
      ? await supabase.from("closed_periods").delete().eq("period", key)
      : await supabase.from("closed_periods").insert({ period: key });
    if (res.error) return res.error.message;
    await loadClosed();
    return null;
  };

  const closeToast = useCallback(() => setToast(null), []);

  // 로그아웃: 이 기기에 저장된 오프라인용 데이터도 함께 지움
  const signOut = useCallback(async () => {
    clearCache();
    setTxs([]);
    setCats([]);
    setBudgets({});
    await supabase.auth.signOut();
  }, []);

  // 현재 기간과 저장된 설정은 브라우저에서 열린 뒤에 읽음 (prerender 때 값이 굳는 것 방지)
  useEffect(() => {
    const s = cachedStartDay();
    setStartDay(s);
    setYm(currentYM(s));
    setIdleMin(getIdleMinutes());
    setHomeLayout(loadLayout());
    setAnchorMs(Date.now());
    setSbCollapsed(getSidebarCollapsed());
    const m = getMaskPref();
    setMask(m);
    setMaskOn(m);
  }, []);

  // 기기 테마가 바뀌면 '기기 설정' 모드일 때 따라감
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (getThemePref() === "system") applyTheme("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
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

  // 2단계 인증을 켠 계정이면 코드 확인이 끝났는지 점검
  useEffect(() => {
    if (uid) installErrorCapture();
    if (!uid) {
      setMfa("checking");
      return;
    }
    let alive = true;
    (async () => {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!alive) return;
      if (error || !data) return setMfa("ok"); // 확인하지 못하면 서버가 판단하도록 통과
      setMfa(data.nextLevel === "aal2" && data.currentLevel !== "aal2" ? "need" : "ok");
    })();
    return () => {
      alive = false;
    };
  }, [uid]);

  // 서버에 저장된 월 시작일을 가져옴 (인터넷이 없거나 설정이 없으면 기기에 저장된 값을 유지)
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    (async () => {
      const { data, error } = await supabase
        .from("user_settings")
        .select("month_start_day, budget_carry")
        .maybeSingle();
      if (!alive || error) return;
      setCarryOn(Boolean(data?.budget_carry));
      const d = clampDay(data?.month_start_day ?? 1);
      cacheStartDay(d);
      if (d !== startDayRef.current) {
        startDayRef.current = d;
        setStartDay(d);
        setYm(currentYM(d));
      }
    })();
    return () => {
      alive = false;
    };
  }, [uid]);

  const changeStartDay = async (d: number): Promise<string | null> => {
    const { error } = await supabase
      .from("user_settings")
      .upsert({ month_start_day: d }, { onConflict: "user_id" });
    if (error) return error.message;
    cacheStartDay(d);
    startDayRef.current = d;
    setStartDay(d);
    setYm(currentYM(d));
    showToast(d === 1 ? "월 시작일을 1일로 바꿨어요" : `월 시작일을 ${d}일로 바꿨어요`);
    return null;
  };

  const toggleMask = () => {
    const v = !maskOn;
    setMask(v);
    saveMaskPref(v);
    setMaskOn(v);
  };

  const applyCats = useCallback((list: Cat[]) => {
    setEmojiMap(list);
    setCats(list);
  }, []);

  const loadCats = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, color, kind, emoji, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      if (isNetworkError(error.message)) {
        const c = readCache<Cat[]>(uid, "cats");
        if (c) applyCats(c.data);
      } else console.error("카테고리 오류:", error);
      return;
    }
    saveCache(uid, "cats", data ?? []);
    applyCats((data ?? []) as Cat[]);
  }, [uid, applyCats]);

  const loadBudgets = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from("budgets").select("key, amount");
    if (error) {
      if (isNetworkError(error.message)) {
        const c = readCache<Record<string, number>>(uid, "budgets");
        if (c) setBudgets(c.data);
      } else console.error("예산 오류:", error);
      return;
    }
    const r: Record<string, number> = {};
    for (const b of data ?? []) r[b.key as string] = Number(b.amount);
    saveCache(uid, "budgets", r);
    setBudgets(r);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    loadCats();
    loadBudgets();
  }, [uid, loadCats, loadBudgets]);

  const loadAliases = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from("merchant_aliases").select("id, keyword, alias");
    if (!error) setAliases((data ?? []) as Alias[]);
  }, [uid]);

  useEffect(() => {
    loadAliases();
  }, [loadAliases]);

  const loadMeta = useCallback(async () => {
    if (!uid) return;
    const [a, b] = await Promise.all([
      supabase
        .from("payment_methods")
        .select("id, name, kind, pay_day, cycle_start_day, pay_offset, match_prefix")
        .order("created_at", { ascending: true }),
      supabase.from("members").select("id, name, emoji").order("created_at", { ascending: true }),
    ]);
    if (!a.error) setMethods((a.data ?? []) as PayMethod[]);
    if (!b.error) setMembers((b.data ?? []) as Member[]);
  }, [uid]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const meta = useMemo(() => ({ methods, members }), [methods, members]);

  const loadOvr = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from("budget_overrides").select("period, key, amount");
    if (error) return;
    setOvr(
      (data ?? []).map((r) => ({
        period: r.period as string,
        key: r.key as string,
        amount: Number(r.amount),
      }))
    );
  }, [uid]);

  useEffect(() => {
    loadOvr();
  }, [loadOvr]);

  const loadClosed = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from("closed_periods").select("period");
    if (!error) setClosed(new Set((data ?? []).map((r) => String(r.period))));
  }, [uid]);

  useEffect(() => {
    loadClosed();
  }, [loadClosed]);

  // 선택한 기간의 거래 조회 (인터넷이 끊기면 이 기기에 저장된 마지막 내용을 보여줌)
  const load = useCallback(async () => {
    if (!ym || !uid) return;
    rangeReload.current();
    const id = ++reqId.current;
    const start = periodStart(ym, startDay);
    const end = periodEnd(ym, startDay);
    const { data, error } = await supabase
      .from("transactions")
      .select(TX_COLUMNS)
      .is("deleted_at", null)
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString())
      .order("occurred_at", { ascending: false });

    if (id !== reqId.current) return;
    const name = `tx-${startDay}-${ym.y}-${ym.m}`;
    if (error) {
      if (isNetworkError(error.message)) {
        const c = readCache<Tx[]>(uid, name);
        setTxs(c?.data ?? []);
        setOffline(true);
      } else {
        console.error("불러오기 오류:", error);
      }
      return;
    }
    saveCache(uid, name, data ?? []);
    setOffline(false);
    setTxs((data ?? []) as Tx[]);
  }, [ym, uid, startDay]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    if (!uid || !ym) return;
    load();
  }, [uid, ym, load]);

  // 로그인 후 한 번: 오늘까지 등록됐어야 할 반복 지출을 내역에 추가
  useEffect(() => {
    if (!uid) return;
    supabase.rpc("run_recurring").then(({ data, error }) => {
      if (error) return; // 오프라인이거나 아직 SQL을 실행하지 않았으면 조용히 넘어감
      const n = Number(data ?? 0);
      if (n > 0) {
        loadRef.current();
        showToast(`반복 지출 ${n}건을 등록했어요`);
      }
    });
  }, [uid, showToast]);

  // 인터넷이 다시 연결되면 새로 불러옴
  useEffect(() => {
    const on = () => {
      if (!uid) return;
      loadRef.current();
      loadCats();
      loadBudgets();
    };
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [uid, loadCats, loadBudgets]);

  // 실시간 구독
  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel("tx-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const r = payload.new as { merchant?: string; amount?: number; source?: string; type?: string };
            if (r.source === "notification" && r.type !== "transfer" && r.merchant) {
              showToast(`💳 새 결제 ${r.merchant} ${won(Number(r.amount ?? 0))}`);
            }
          }
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => loadRef.current(), 300);
        }
      )
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [uid, showToast]);

  // 자동 로그아웃 (설정한 시간 동안 사용이 없을 때)
  useEffect(() => {
    if (!uid || idleMin <= 0) return;
    const limit = idleMin * 60_000;
    let t: ReturnType<typeof setTimeout>;
    let lastWrite = 0;
    const expired = () => Date.now() - lastActive() > limit;
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (expired()) signOut();
        else arm();
      }, limit);
    };
    const mark = () => {
      const n = Date.now();
      if (n - lastWrite < 5000) return;
      lastWrite = n;
      touchActive();
      arm();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (expired()) signOut();
      else mark();
    };

    if (expired()) {
      signOut();
      return;
    }
    arm();

    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, mark));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [uid, idleMin, signOut]);

  // ── 삭제 / 복구 / 일괄 변경 ──
  const restoreTx = async (ids: string[]) => {
    const { error } = await supabase.from("transactions").update({ deleted_at: null }).in("id", ids);
    if (error) {
      showToast(`복구하지 못했어요: ${error.message}`);
      return;
    }
    load();
  };

  const deleteTx = async (ids: string[]) => {
    if (!checkClosed(await datesOf(ids))) return;
    const { error } = await supabase
      .from("transactions")
      .update({ deleted_at: new Date().toISOString() })
      .in("id", ids);
    if (error) {
      showToast(`삭제하지 못했어요: ${error.message}`);
      return;
    }
    load();
    showToast(
      ids.length === 1 ? "내역을 삭제했어요" : `${ids.length}건을 삭제했어요`,
      () => restoreTx(ids)
    );
  };

  const bulkCategory = async (ids: string[], categoryId: string | null) => {
    if (!checkClosed(await datesOf(ids))) return;
    const { error } = await supabase
      .from("transactions")
      .update({ category_id: categoryId })
      .in("id", ids);
    if (error) {
      showToast(`변경하지 못했어요: ${error.message}`);
      return;
    }
    load();
    showToast(`${ids.length}건의 카테고리를 바꿨어요`);
  };

  const bulkType = async (ids: string[], type: "expense" | "transfer") => {
    if (!checkClosed(await datesOf(ids))) return;
    const patch = type === "transfer" ? { type, category_id: null } : { type };
    const { error } = await supabase.from("transactions").update(patch).in("id", ids);
    if (error) {
      showToast(`변경하지 못했어요: ${error.message}`);
      return;
    }
    load();
    showToast(
      type === "transfer" ? `${ids.length}건을 이체로 표시했어요` : `${ids.length}건의 이체 표시를 해제했어요`
    );
  };

  // 목록에서 카테고리 바로 변경 + 규칙 학습
  const changeCategory = async (t: Tx, value: string) => {
    if (!checkClosed([t.occurred_at])) return;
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
    if (categoryId) await learnRule(t.merchant, categoryId, t.type === "income" ? "income" : "expense");
    load();
  };

  const catMap = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const stats = useMemo(
    () => (ym ? computeStats(txs, ym, catMap, startDay) : EMPTY_STATS),
    [txs, ym, catMap, startDay]
  );

  // 선택한 기간 (월·주·분기·직접 지정)
  const range = useMemo<DateRange | null>(
    () => (ym && anchorMs !== null ? buildRange(rangeMode, ym, startDay, anchorMs, custom) : null),
    [ym, anchorMs, rangeMode, startDay, custom]
  );
  const rangeKey = range ? `${range.mode}-${range.start.getTime()}-${range.end.getTime()}` : "";

  const loadRange = useCallback(async () => {
    if (!uid || !range || range.mode === "month") return;
    const id = ++rangeReq.current;
    const key = rangeKey;
    const res = await fetchAll<Tx>((f, t) =>
      supabase
        .from("transactions")
        .select(TX_COLUMNS)
        .is("deleted_at", null)
        .gte("occurred_at", range.start.toISOString())
        .lt("occurred_at", range.end.toISOString())
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(f, t)
    );
    if (id !== rangeReq.current) return;
    if (res.error) {
      console.error("기간 조회 오류:", res.error);
      return;
    }
    setRangeLoaded({ key, rows: res.data });
  }, [uid, range, rangeKey]);

  useEffect(() => {
    rangeReload.current = loadRange;
  }, [loadRange]);

  useEffect(() => {
    loadRange();
  }, [loadRange]);

  // 홈·내역·통계가 보여줄 내역과 통계 (월이면 기존 값 그대로)
  const viewTxs =
    rangeMode === "month" ? txs : rangeLoaded && rangeLoaded.key === rangeKey ? rangeLoaded.rows : NO_TXS;
  const viewStats = useMemo(
    () => (range && range.mode !== "month" ? computeRangeStats(viewTxs, range, catMap) : stats),
    [range, viewTxs, catMap, stats]
  );

  // 이월이 켜져 있으면 바로 지난 기간의 지출을 가져옴
  useEffect(() => {
    if (!uid || !ym || !carryOn) return;
    let alive = true;
    const pk = `${startDay}-${ym.y}-${ym.m}`;
    (async () => {
      const pv = shiftYM(ym, -1);
      const res = await fetchAll<{ amount: number; category_id: string | null }>((f, t) =>
        supabase
          .from("transactions")
          .select("amount, category_id")
          .eq("type", "expense")
          .is("deleted_at", null)
          .gte("occurred_at", periodStart(pv, startDay).toISOString())
          .lt("occurred_at", periodEnd(pv, startDay).toISOString())
          .order("id")
          .range(f, t)
      );
      if (!alive) return;
      if (res.error) {
        setPrevSpent(null);
        return;
      }
      const byCat: Record<string, number> = {};
      let total = 0;
      for (const r of res.data) {
        const a = Number(r.amount);
        total += a;
        if (r.category_id) byCat[r.category_id] = (byCat[r.category_id] ?? 0) + a;
      }
      setPrevSpent({ key: pk, snap: { total, byCat } });
    })();
    return () => {
      alive = false;
    };
  }, [uid, ym, startDay, carryOn]);

  const calc = useMemo(() => {
    if (!ym) return { eff: budgets, carry: {} as Record<string, number>, overridden: new Set<string>() };
    const snap = carryOn && prevSpent?.key === `${startDay}-${ym.y}-${ym.m}` ? prevSpent.snap : null;
    return computeBudgets(budgets, ovr, ym, shiftYM(ym, -1), carryOn, snap);
  }, [budgets, ovr, ym, startDay, carryOn, prevSpent]);
  const effBudgets = calc.eff;

  const changeCarry = async (v: boolean): Promise<string | null> => {
    const { error } = await supabase
      .from("user_settings")
      .upsert({ budget_carry: v }, { onConflict: "user_id" });
    if (error) return error.message;
    setCarryOn(v);
    return null;
  };

  const moveMonth = (delta: number) => setYm((prev) => (prev ? shiftYM(prev, delta) : prev));

  // 홈·내역·통계에서는 선택한 기간 단위로, 그 외 탭에서는 월 단위로 이동
  const rangeUi = tab === "home" || tab === "tx" || tab === "stats";

  const moveRange = (delta: number) => {
    const viaRange = rangeUi && rangeMode !== "month";
    if (!viaRange) {
      if (delta > 0 && stats.isCurrent) return;
      moveMonth(delta);
      return;
    }
    if (delta > 0 && range && range.end.getTime() > Date.now()) return;
    if (rangeMode === "custom") setCustom((c) => (c ? shiftCustom(c, delta) : c));
    else setAnchorMs((a) => (a === null ? a : shiftAnchor(rangeMode, a, delta)));
  };

  const moveRangeRef = useRef(moveRange);
  useEffect(() => {
    moveRangeRef.current = moveRange;
  });

  const applyRange = (sel: RangeSel) => {
    setRangeMode(sel.mode);
    if (sel.mode === "month") setYm(currentYM(startDay));
    else if (sel.mode === "custom") {
      if (sel.custom) setCustom(sel.custom);
    } else setAnchorMs(Date.now());
  };

  const goTx = (f: TxFilter) => {
    setTxFilter(f);
    setTab("tx");
  };

  const changeLayout = (l: HomeLayout) => {
    saveLayout(l);
    setHomeLayout(l);
  };

  // PC 단축키 (입력 중이거나 창이 열려 있으면 동작하지 않음)
  useEffect(() => {
    if (!uid) return;
    const tabs: Tab[] = ["home", "tx", "stats", "budget", "assets", "settings"];
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const el = e.target as HTMLElement | null;
      if (el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable)) return;
      if (sheet || detail || helpOpen) return;
      if (e.code === "KeyN") {
        e.preventDefault();
        setSheet({ tx: null });
      } else if (e.code === "Slash" && e.shiftKey) {
        e.preventDefault();
        setHelpOpen(true);
      } else if (e.code === "Slash") {
        e.preventDefault();
        setTab("tx");
        setTimeout(() => document.getElementById("tx-search")?.focus(), 80);
      } else if (e.key === "ArrowLeft" && tab !== "settings" && tab !== "assets") {
        moveRangeRef.current(-1);
      } else if (e.key === "ArrowRight" && tab !== "settings" && tab !== "assets") {
        moveRangeRef.current(1);
      } else if (/^Digit[1-6]$/.test(e.code)) {
        setTab(tabs[Number(e.code.slice(5)) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [uid, sheet, detail, helpOpen, tab, stats.isCurrent]);

  const toggleSidebar = () => {
    const v = !sbCollapsed;
    saveSidebarCollapsed(v);
    setSbCollapsed(v);
  };

  // Ctrl+K(Mac은 Cmd+K)로 명령 팔레트 열기
  useEffect(() => {
    if (!uid) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [uid]);

  const commands: Command[] = [
    { id: "go-home", label: "홈으로 이동", hint: "1", keywords: "home", run: () => setTab("home") },
    { id: "go-tx", label: "내역으로 이동", hint: "2", keywords: "list 거래", run: () => setTab("tx") },
    { id: "go-stats", label: "통계로 이동", hint: "3", keywords: "stats 분석", run: () => setTab("stats") },
    { id: "go-plan", label: "계획으로 이동", hint: "4", keywords: "예산 목표 반복 할부", run: () => setTab("budget") },
    { id: "go-assets", label: "자산으로 이동", hint: "5", keywords: "순자산 계좌 잔액 대출", run: () => setTab("assets") },
    { id: "go-settings", label: "설정으로 이동", hint: "6", keywords: "settings 카테고리 태그", run: () => setTab("settings") },
    { id: "add", label: "내역 추가", hint: "N", keywords: "입력 새 추가", run: () => setSheet({ tx: null }) },
    {
      id: "cleanup",
      label: "정리함 열기",
      keywords: "미분류 중복 확인 필요 정리",
      run: () => {
        setTab("tx");
        setTxPane("cleanup");
      },
    },
    { id: "prev", label: "이전 기간으로", hint: "←", run: () => moveRange(-1) },
    { id: "next", label: "다음 기간으로", hint: "→", run: () => moveRange(1) },
    { id: "range-month", label: "월 단위로 보기", keywords: "월간", run: () => applyRange({ mode: "month" }) },
    { id: "range-week", label: "주 단위로 보기", keywords: "주간 week", run: () => applyRange({ mode: "week" }) },
    { id: "range-quarter", label: "분기 단위로 보기", keywords: "분기 quarter", run: () => applyRange({ mode: "quarter" }) },
    { id: "mask", label: maskOn ? "금액 보이기" : "금액 가리기", keywords: "숨기기 가리기", run: toggleMask },
    { id: "theme-light", label: "라이트 테마로", keywords: "밝게", run: () => setThemePref("light") },
    { id: "theme-dark", label: "다크 테마로", keywords: "어둡게", run: () => setThemePref("dark") },
    { id: "theme-system", label: "기기 설정 테마로", run: () => setThemePref("system") },
    { id: "help", label: "단축키 도움말", hint: "?", run: () => setHelpOpen(true) },
    { id: "logout", label: "로그아웃", run: () => signOut() },
  ];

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
                touchActive();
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

  if (mfa === "checking") {
    return (
      <div className="flex min-h-dvh items-center justify-center text-neutral-500">확인 중...</div>
    );
  }
  if (mfa === "need") return <MfaGate onSignOut={signOut} />;

  const userEmail = session.user.email ?? "";
  const openAdd = () => setSheet({ tx: null });

  return (
    <StartDayContext.Provider value={startDay}>
      <AliasContext.Provider value={aliases}>
        <DetailContext.Provider value={setDetail}>
          <MetaContext.Provider value={meta}>
            <div
              className="min-h-dvh bg-[#f6f7fb] text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
              style={{ "--sbw": sbCollapsed ? "5rem" : "16rem" } as React.CSSProperties}
            >
              {/* 사이드바 (PC) */}
              <aside
                className={`fixed inset-y-0 left-0 hidden flex-col border-r border-black/5 bg-white/70 backdrop-blur-xl transition-[width] lg:flex lg:w-(--sbw) dark:border-white/10 dark:bg-neutral-900/60 ${sbCollapsed ? "p-3" : "p-5"
                  }`}
              >
                <div className={`mb-6 flex items-center ${sbCollapsed ? "justify-center" : "gap-3 px-2"}`}>
                  <Logo size={sbCollapsed ? 32 : 36} />
                  {!sbCollapsed && (
                    <div>
                      <p className="text-lg font-extrabold leading-tight tracking-tight">{APP_NAME}</p>
                      <p className="text-[11px] text-neutral-500">{TAGLINE}</p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setPaletteOpen(true)}
                  title="빠른 실행 (Ctrl+K)"
                  className={`mb-3 flex h-10 items-center rounded-2xl bg-neutral-100 text-sm text-neutral-500 active:bg-neutral-200 dark:bg-neutral-800 ${sbCollapsed ? "justify-center" : "gap-2 px-3"
                    }`}
                >
                  <Search size={16} />
                  {!sbCollapsed && (
                    <>
                      <span className="flex-1 text-left">빠른 실행</span>
                      <kbd className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:bg-neutral-700">
                        Ctrl K
                      </kbd>
                    </>
                  )}
                </button>

                <nav className="flex-1 space-y-1">
                  {NAV.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      onClick={() => setTab(id)}
                      title={label}
                      className={`flex h-11 w-full items-center rounded-2xl text-sm font-medium transition ${sbCollapsed ? "justify-center" : "gap-3 px-3"
                        } ${tab === id
                          ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                          : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                        }`}
                    >
                      <Icon size={20} />
                      {!sbCollapsed && <span className="flex-1 text-left">{label}</span>}
                      {!sbCollapsed && id === "tx" && stats.uncatCount > 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                          {stats.uncatCount}
                        </span>
                      )}
                    </button>
                  ))}
                </nav>

                <button
                  onClick={openAdd}
                  title="내역 추가"
                  className={`${primaryBtn} mb-3 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25`}
                  style={{ backgroundImage: gradient }}
                >
                  <Plus size={20} />
                  {!sbCollapsed && "내역 추가"}
                </button>

                {sbCollapsed ? (
                  <button
                    onClick={signOut}
                    title="로그아웃"
                    className="mb-2 flex h-10 items-center justify-center rounded-2xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <LogOut size={18} />
                  </button>
                ) : (
                  <div className="mb-2 flex items-center gap-3 rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-800">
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
                )}

                <button
                  onClick={toggleSidebar}
                  title={sbCollapsed ? "사이드바 펼치기" : "사이드바 접기"}
                  className={`flex h-9 items-center rounded-xl text-xs text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${sbCollapsed ? "justify-center" : "gap-2 px-3"
                    }`}
                >
                  {sbCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
                  {!sbCollapsed && "사이드바 접기"}
                </button>
              </aside>

              <div className="transition-[padding] lg:pl-(--sbw)">
                {/* 상단 바 */}
                <header className="sticky top-0 z-10 bg-[#f6f7fb]/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:bg-neutral-950/80">
                  <div className={`mx-auto flex ${WIDTH[tab]} items-center justify-between gap-3 px-4 py-3 lg:px-8 lg:py-4`}>
                    <div className="flex items-center gap-2 lg:hidden">
                      <Logo size={30} />
                      <span className="text-lg font-extrabold tracking-tight">{APP_NAME}</span>
                    </div>
                    <h1 className="hidden text-2xl font-extrabold tracking-tight lg:block">{TITLES[tab]}</h1>
                    <div className="flex items-center gap-1">
                      {tab !== "settings" && tab !== "assets" &&
                        (rangeUi && range ? (
                          <RangeBar
                            range={range}
                            canNext={range.end.getTime() <= Date.now()}
                            onMove={moveRange}
                            onOpen={() => setRangeSheet(true)}
                          />
                        ) : (
                          <MonthSwitch
                            ym={ym}
                            sub={rangeText(ym, startDay)}
                            isCurrent={stats.isCurrent}
                            onMove={moveMonth}
                          />
                        ))}
                      <button
                        onClick={() => setPaletteOpen(true)}
                        aria-label="빠른 실행"
                        className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800"
                      >
                        <Search size={19} />
                      </button>
                      <button
                        onClick={toggleMask}
                        aria-label={maskOn ? "금액 보이기" : "금액 가리기"}
                        className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800"
                      >
                        {maskOn ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                  </div>
                </header>

                <main className={`mx-auto ${WIDTH[tab]} p-4 pb-32 lg:px-8 lg:pb-12`}>
                  {offline && (
                    <div className="mb-4 flex items-start gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900">
                      <WifiOff size={16} className="mt-0.5 shrink-0" />
                      <span>오프라인이에요. 마지막으로 저장된 내용을 보여드려요. 수정은 온라인에서만 가능해요.</span>
                    </div>
                  )}

                  {(tab === "home" || tab === "tx") && rangeMode === "month" && (
                    <ClosedBar
                      closed={closed.has(periodKey(ym))}
                      canClose={periodEnd(ym, startDay).getTime() <= Date.now()}
                      onToggle={toggleClosed}
                    />
                  )}
                  <div key={tab}>
                    {tab === "home" && (
                      <HomeView
                        ym={ym}
                        stats={viewStats}
                        txs={viewTxs}
                        cats={cats}
                        catMap={catMap}
                        budgets={effBudgets}
                        onOpen={(t) => setSheet({ tx: t })}
                        onCat={changeCategory}
                        goTx={goTx}
                        goBudget={() => setTab("budget")}
                        layout={homeLayout}
                        range={range}
                        insight={
                          offline || rangeMode !== "month" ? null : (
                            <InsightCard ym={ym} stats={stats} budgets={effBudgets} catMap={catMap} />
                          )
                        }
                      />
                    )}
                    {tab === "tx" && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 rounded-2xl bg-white p-1 ring-1 ring-black/5 sm:max-w-xs dark:bg-neutral-900 dark:ring-white/10">
                          {(
                            [
                              { id: "list", label: "내역" },
                              { id: "cleanup", label: "정리함" },
                            ] as const
                          ).map((o) => (
                            <button
                              key={o.id}
                              onClick={() => setTxPane(o.id)}
                              className={`h-10 rounded-xl text-sm font-semibold transition ${txPane === o.id ? "bg-indigo-600 text-white" : "text-neutral-500"
                                }`}
                            >
                              {o.label}
                            </button>
                          ))}
                        </div>
                        {txPane === "list" ? (
                          <TxView
                            key={`${startDay}-${ym.y}-${ym.m}-${rangeKey}`}
                            txs={viewTxs}
                            calendar={rangeMode === "month"}
                            ym={ym}
                            cats={cats}
                            catMap={catMap}
                            filter={txFilter}
                            setFilter={setTxFilter}
                            onOpen={(t) => setSheet({ tx: t })}
                            onCat={changeCategory}
                            onBulkCategory={bulkCategory}
                            onBulkDelete={deleteTx}
                            onBulkType={bulkType}
                          />
                        ) : (
                          <CleanupView
                            cats={cats}
                            catMap={catMap}
                            txs={txs}
                            onOpen={(t) => setSheet({ tx: t })}
                            onCat={changeCategory}
                            onDelete={deleteTx}
                          />
                        )}
                      </div>
                    )}
                    {tab === "stats" &&
                      (offline ? (
                        <div className={`${card} py-14 text-center text-neutral-500`}>
                          <WifiOff size={28} className="mx-auto" />
                          <p className="mt-3 text-sm">통계는 온라인에서만 볼 수 있어요</p>
                        </div>
                      ) : (
                        <StatsView
                          ym={ym}
                          txs={txs}
                          stats={stats}
                          catMap={catMap}
                          budgets={effBudgets}
                          range={range}
                          rangeTxs={viewTxs}
                          rangeStats={viewStats}
                        />
                      ))}
                    {tab === "budget" && (
                      <PlanView
                        cats={cats}
                        catMap={catMap}
                        stats={stats}
                        ym={ym}
                        txs={txs}
                        budgets={budgets}
                        calc={calc}
                        carryOn={carryOn}
                        onCarry={changeCarry}
                        onBudgetSaved={() => {
                          loadBudgets();
                          loadOvr();
                        }}
                        onChanged={load}
                      />
                    )}
                    {tab === "assets" && <AssetsView />}
                    {tab === "settings" && (
                      <div className="grid items-start gap-4 xl:grid-cols-2">
                        <div className="space-y-4">
                          <PrefsSection idleMin={idleMin} onIdleChange={setIdleMin} />
                          <HomeCardsSection layout={homeLayout} onChange={changeLayout} />
                          <AccentSection />
                          <ShortcutsCard />
                          <PeriodSection startDay={startDay} onChange={changeStartDay} />
                          <AliasSection aliases={aliases} onChanged={loadAliases} />
                          <RulePack
                            cats={cats}
                            onDone={() => {
                              loadCats();
                              load();
                            }}
                          />
                          <PaymentMethods
                            methods={methods}
                            onChanged={() => {
                              loadMeta();
                              load();
                            }}
                          />
                          <MembersSection
                            members={members}
                            onChanged={() => {
                              loadMeta();
                              load();
                            }}
                          />
                          <CalendarSync />
                          <TagManager onChanged={load} />
                          <PasswordSection email={userEmail} />
                          <MfaSection />
                          <SessionsSection />
                          <NotifySection />
                          <ActivitySection />
                          <BackupSection />
                          <ErrorSection />
                          <TrashSection catMap={catMap} onRestored={load} />
                          <AccountSection onDeleted={signOut} />
                        </div>
                        <SettingsView
                          email={userEmail}
                          cats={cats}
                          onCatsChanged={() => {
                            loadCats();
                            load();
                          }}
                          onSignOut={signOut}
                        />
                      </div>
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
                <div className="mx-auto grid h-16 max-w-xl grid-cols-6">
                  {NAV.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      onClick={() => setTab(id)}
                      className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${tab === id ? "text-indigo-600 dark:text-indigo-300" : "text-neutral-400"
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
                  onDelete={(t) => deleteTx([t.id])}
                  confirmClosed={checkClosed}
                />
              )}
              {detail && (
                <DetailSheet
                  key={detail.kind === "merchant" ? `m:${detail.name}` : `c:${detail.id}`}
                  target={detail}
                  cats={cats}
                  aliases={aliases}
                  onClose={() => setDetail(null)}
                />
              )}

              {helpOpen && <ShortcutsSheet onClose={() => setHelpOpen(false)} />}
              {paletteOpen && (
                <CommandPalette
                  commands={commands}
                  onClose={() => setPaletteOpen(false)}
                  onOpenTx={(t) => setSheet({ tx: t })}
                />
              )}
              {rangeSheet && range && (
                <RangeSheet range={range} onClose={() => setRangeSheet(false)} onApply={applyRange} />
              )}
              <Toast toast={toast} onClose={closeToast} />
            </div>
          </MetaContext.Provider>
        </DetailContext.Provider>
      </AliasContext.Provider>
    </StartDayContext.Provider>
  );
}