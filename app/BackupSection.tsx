"use client";
import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { card } from "./ui";
import { pad, supabase } from "./lib";

// 복원할 때 참조 관계를 지키는 순서
const TABLES: { name: string; order: string; conflict: string; label: string }[] = [
  { name: "categories", order: "id", conflict: "id", label: "카테고리" },
  { name: "accounts", order: "id", conflict: "id", label: "자산 계정" },
  { name: "payment_methods", order: "id", conflict: "id", label: "결제수단" },
  { name: "members", order: "id", conflict: "id", label: "멤버" },
  { name: "transactions", order: "id", conflict: "id", label: "내역" },
  { name: "category_rules", order: "id", conflict: "id", label: "분류 규칙" },
  { name: "budgets", order: "id", conflict: "user_id,key", label: "예산" },
  { name: "budget_overrides", order: "id", conflict: "user_id,period,key", label: "월별 예산 조정" },
  { name: "favorites", order: "id", conflict: "id", label: "즐겨찾기" },
  { name: "recurring", order: "id", conflict: "id", label: "반복 지출" },
  { name: "goals", order: "id", conflict: "id", label: "저축 목표" },
  { name: "installments", order: "id", conflict: "id", label: "할부·대출" },
  { name: "merchant_aliases", order: "id", conflict: "id", label: "가맹점 별칭" },
  { name: "annual_budgets", order: "id", conflict: "id", label: "연간 예산" },
  { name: "period_notes", order: "id", conflict: "user_id,period", label: "월간 회고" },
  { name: "user_settings", order: "user_id", conflict: "user_id", label: "설정" },
  { name: "account_snapshots", order: "id", conflict: "id", label: "자산 기록" },
  { name: "saved_searches", order: "id", conflict: "id", label: "저장된 검색" },
  { name: "closed_periods", order: "id", conflict: "user_id,period", label: "마감한 기간" },
  { name: "splits", order: "id", conflict: "id", label: "정산" },
  { name: "tax_settings", order: "year", conflict: "user_id,year", label: "연말정산 설정" },
  { name: "challenges", order: "id", conflict: "id", label: "챌린지" },
];

type Msg = { ok: boolean; text: string } | null;
type Pending = { name: string; at: string | null; tables: Record<string, unknown[]>; total: number };

async function dump(onProgress: (t: string) => void) {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) {
    onProgress(t.label);
    const all: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from(t.name)
        .select("*")
        .order(t.order)
        .range(from, from + 999);
      if (error) return { tables, error: `${t.label}: ${error.message}` };
      all.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[t.name] = all;
  }
  return { tables, error: null as string | null };
}

export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [progress, setProgress] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [done, setDone] = useState(false);

  const exportAll = async () => {
    setBusy(true);
    setMsg(null);
    const res = await dump((l) => setProgress(`${l} 불러오는 중...`));
    setProgress("");
    if (res.error) {
      setBusy(false);
      return setMsg({ ok: false, text: `백업하지 못했어요. ${res.error}` });
    }
    const now = new Date();
    const payload = { app: "chagok", version: 1, exportedAt: now.toISOString(), tables: res.tables };
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `차곡_백업_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const total = Object.values(res.tables).reduce((s, r) => s + r.length, 0);
    setBusy(false);
    setMsg({ ok: true, text: `${total.toLocaleString("ko-KR")}개 항목을 백업 파일로 저장했어요` });
  };

  const pick = async (file: File) => {
    setMsg(null);
    setDone(false);
    if (file.size > 60 * 1024 * 1024) return setMsg({ ok: false, text: "파일이 너무 커요 (최대 60MB)" });
    let json: { app?: string; version?: number; exportedAt?: string; tables?: Record<string, unknown> };
    try {
      json = JSON.parse(await file.text());
    } catch {
      return setMsg({ ok: false, text: "올바른 JSON 파일이 아니에요" });
    }
    if (json?.app !== "chagok" || json.version !== 1 || typeof json.tables !== "object" || !json.tables) {
      return setMsg({ ok: false, text: "차곡 백업 파일이 아니에요" });
    }
    const tables: Record<string, unknown[]> = {};
    let total = 0;
    for (const t of TABLES) {
      const rows = json.tables[t.name];
      if (Array.isArray(rows) && rows.length > 0) {
        tables[t.name] = rows;
        total += rows.length;
      }
    }
    if (total === 0) return setMsg({ ok: false, text: "복원할 항목이 없어요" });
    setPending({ name: file.name, at: json.exportedAt ?? null, tables, total });
  };

  const restore = async () => {
    if (!pending) return;
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) return setMsg({ ok: false, text: "로그인 정보를 확인하지 못했어요" });

    setBusy(true);
    setMsg(null);
    let count = 0;
    for (const t of TABLES) {
      const rows = pending.tables[t.name];
      if (!rows) continue;
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows
          .slice(i, i + 500)
          .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
          .map((r) => ({ ...r, user_id: uid }));
        setProgress(`${t.label} 복원 중... ${count.toLocaleString("ko-KR")}/${pending.total.toLocaleString("ko-KR")}`);
        const { error } = await supabase.from(t.name).upsert(chunk, { onConflict: t.conflict });
        if (error) {
          setBusy(false);
          setProgress("");
          return setMsg({
            ok: false,
            text: `${t.label} 복원 중 오류가 났어요: ${error.message} (이전 항목까지는 복원됐어요)`,
          });
        }
        count += chunk.length;
      }
    }
    setBusy(false);
    setProgress("");
    setPending(null);
    setDone(true);
    setMsg({ ok: true, text: `${count.toLocaleString("ko-KR")}개 항목을 복원했어요` });
  };

  return (
    <section className={card}>
      <h2 className="font-bold">백업과 복원</h2>
      <p className="mt-1 text-sm text-neutral-500">
        내역, 카테고리, 예산, 목표, 자산 등 모든 데이터를 한 파일로 저장하고, 같은 파일로 되돌려요. 파일에는 금융
        정보가 들어 있으니 안전한 곳에 보관하세요.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={exportAll}
          disabled={busy}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          <Download size={16} /> 백업 만들기
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          <Upload size={16} /> 파일에서 복원
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) pick(f);
          }}
        />
      </div>

      {progress && <p className="mt-3 text-sm text-neutral-500">{progress}</p>}
      {msg && (
        <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
      )}
      {done && (
        <button
          onClick={() => window.location.reload()}
          className="mt-2 h-10 w-full rounded-xl bg-indigo-600 text-sm font-semibold text-white"
        >
          새로고침해서 확인하기
        </button>
      )}

      {pending && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20">
          <p className="text-sm font-semibold">
            {pending.name}
            {pending.at && ` · ${new Date(pending.at).toLocaleDateString("ko-KR")} 백업`}
          </p>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {TABLES.filter((t) => pending.tables[t.name]).map((t) => (
              <li key={t.name} className="flex justify-between">
                <span>{t.label}</span>
                <span className="tabular-nums">{pending.tables[t.name].length.toLocaleString("ko-KR")}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs">
            같은 항목은 백업 내용으로 갱신하고, 없는 항목은 추가해요. 백업 이후에 바꾼 내용은 되돌아갈 수 있어요.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setPending(null)}
              disabled={busy}
              className="h-10 rounded-xl bg-white text-sm font-semibold ring-1 ring-black/10 dark:bg-neutral-900"
            >
              취소
            </button>
            <button
              onClick={restore}
              disabled={busy}
              className="h-10 rounded-xl bg-amber-600 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "복원 중..." : "복원하기"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}