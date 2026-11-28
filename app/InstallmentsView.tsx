"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, ProgressBar, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { Cat, pad, supabase, uuid, won } from "./lib";
import { clampedDate, daysUntil, instNextDue } from "./schedule";

type Inst = {
  id: string;
  name: string;
  kind: "installment" | "loan";
  monthly_amount: number;
  total_months: number;
  paid_count: number;
  day_of_month: number;
  start_month: string;
  record_expense: boolean;
  category_id: string | null;
};

const COLS =
  "id, name, kind, monthly_amount, total_months, paid_count, day_of_month, start_month, record_expense, category_id";
const KIND: Record<Inst["kind"], string> = { installment: "할부", loan: "대출" };
const dstr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// 첫 납부일부터 오늘 이전에 지난 회차 수 (이미 납부했다고 보는 기본값)
function autoPaid(first: string, months: number) {
  if (!first || months <= 0) return 0;
  const st = new Date(`${first}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let n = 0;
  while (n < months && clampedDate(st.getFullYear(), st.getMonth() + n, st.getDate()) < today) n++;
  return n;
}

function InstForm({
  inst,
  cats,
  onClose,
  onSaved,
}: {
  inst: Inst | null;
  cats: Cat[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<Inst["kind"]>(inst?.kind ?? "installment");
  const [name, setName] = useState(inst?.name ?? "");
  const [monthly, setMonthly] = useState(inst ? String(inst.monthly_amount) : "");
  const [months, setMonths] = useState(inst ? String(inst.total_months) : "");
  const [first, setFirst] = useState(() => {
    if (!inst) return "";
    const st = new Date(`${inst.start_month}T00:00:00`);
    return dstr(clampedDate(st.getFullYear(), st.getMonth(), inst.day_of_month));
  });
  const [paid, setPaid] = useState(inst ? String(inst.paid_count) : "");
  const [record, setRecord] = useState(inst?.record_expense ?? false);
  const [categoryId, setCategoryId] = useState(inst?.category_id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const auto = autoPaid(first, Number(months));

  const save = async () => {
    const mon = Number(monthly);
    const mo = Number(months);
    if (!name.trim()) return setError("이름을 입력해 주세요");
    if (!mon || mon <= 0) return setError("월 납부액을 입력해 주세요");
    if (!mo || mo < 1 || mo > 600) return setError("총 개월 수는 1~600 사이로 입력해 주세요");
    if (!first) return setError("첫 납부일을 선택해 주세요");
    const st = new Date(`${first}T00:00:00`);
    if (isNaN(st.getTime())) return setError("첫 납부일을 확인해 주세요");

    setBusy(true);
    setError("");
    const row = {
      name: name.trim(),
      kind,
      monthly_amount: mon,
      total_months: mo,
      paid_count: Math.min(paid === "" ? auto : Number(paid), mo),
      day_of_month: st.getDate(),
      start_month: `${st.getFullYear()}-${pad(st.getMonth() + 1)}-01`,
      record_expense: record,
      category_id: record && categoryId ? categoryId : null,
    };
    const res = inst
      ? await supabase.from("installments").update(row).eq("id", inst.id)
      : await supabase.from("installments").insert(row);
    if (res.error) {
      setError(res.error.message);
      setBusy(false);
      return;
    }
    onSaved();
    onClose();
  };

  const remove = async () => {
    if (!inst || !confirm(`'${inst.name}'을(를) 삭제할까요?\n이미 기록된 지출 내역은 그대로 남아요.`)) return;
    const { error: err } = await supabase.from("installments").delete().eq("id", inst.id);
    if (err) return setError(err.message);
    onSaved();
    onClose();
  };

  return (
    <Sheet title={inst ? "할부·대출 수정" : "할부·대출 추가"} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
          {(["installment", "loan"] as const).map((k) => (
            <button
              key={k}
              onClick={() => {
                setKind(k);
                if (!inst) setRecord(k === "loan");
              }}
              className={`h-10 rounded-xl text-sm font-semibold transition ${
                kind === k ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
              }`}
            >
              {KIND[k]}
            </button>
          ))}
        </div>
        <input
          className={inputCls}
          placeholder="이름 (예: 노트북 할부, 전세대출)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={`${inputCls} text-xl font-bold tabular-nums`}
          inputMode="numeric"
          placeholder="월 납부액"
          value={monthly ? Number(monthly).toLocaleString("ko-KR") : ""}
          onChange={(e) => setMonthly(e.target.value.replace(/\D/g, ""))}
        />
        <input
          className={inputCls}
          inputMode="numeric"
          placeholder="총 개월 수 (예: 12)"
          value={months}
          onChange={(e) => setMonths(e.target.value.replace(/\D/g, "").slice(0, 3))}
        />
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">첫 납부일</p>
          <input className={inputCls} type="date" value={first} onChange={(e) => setFirst(e.target.value)} />
        </div>
        <div>
          <p className="mb-1 px-1 text-xs text-neutral-500">이미 납부한 횟수 (비우면 자동 계산: {auto}회)</p>
          <input
            className={inputCls}
            inputMode="numeric"
            placeholder={String(auto)}
            value={paid}
            onChange={(e) => setPaid(e.target.value.replace(/\D/g, "").slice(0, 3))}
          />
        </div>
        <button
          onClick={() => setRecord((v) => !v)}
          className="flex w-full items-center gap-3 rounded-2xl bg-neutral-100 p-3 text-left dark:bg-neutral-800"
        >
          <span
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${
              record ? "bg-indigo-600" : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                record ? "left-[22px]" : "left-0.5"
              }`}
            />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">납부할 때 지출 내역에도 기록</span>
            <span className="block text-xs text-neutral-500">
              카드 할부는 결제 때 전액이 이미 기록되니 꺼 두고, 대출 상환은 켜 두세요
            </span>
          </span>
        </button>
        {record && (
          <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">카테고리 (미분류)</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2 pt-1">
          {inst && (
            <button
              onClick={remove}
              aria-label="삭제"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-500 active:bg-red-100 dark:bg-red-500/15"
            >
              <Trash2 size={20} />
            </button>
          )}
          <button
            onClick={save}
            disabled={busy}
            className={`${primaryBtn} flex-1`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

export function InstallmentsView({ cats, onChanged }: { cats: Cat[]; onChanged: () => void }) {
  const [items, setItems] = useState<Inst[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ inst: Inst | null } | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("installments")
      .select(COLS)
      .order("created_at", { ascending: true });
    if (err) {
      setError("불러오지 못했어요. 온라인 상태에서 다시 열어 주세요.");
      setItems([]);
      return;
    }
    setError("");
    setItems(
      (data ?? []).map((r) => ({
        ...(r as Inst),
        monthly_amount: Number(r.monthly_amount),
      }))
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pay = async (i: Inst) => {
    const next = i.paid_count + 1;
    if (i.record_expense) {
      const { error: e1 } = await supabase.from("transactions").insert({
        id: uuid(),
        amount: i.monthly_amount,
        type: "expense",
        merchant: i.name,
        category_id: i.category_id,
        occurred_at: new Date().toISOString(),
        memo: "",
        tags: [i.kind === "loan" ? "대출" : "할부"],
        source: "manual",
        dedupe_hash: `inst-${i.id}-${next}`,
      });
      if (e1 && e1.code !== "23505") return setError(e1.message);
    }
    const { error: e2 } = await supabase.from("installments").update({ paid_count: next }).eq("id", i.id);
    if (e2) return setError(e2.message);
    await load();
    onChanged();
  };

  const active = (items ?? []).filter((i) => i.paid_count < i.total_months);
  const monthlySum = active.reduce((sum, i) => sum + i.monthly_amount, 0);
  const remainSum = active.reduce((sum, i) => sum + (i.total_months - i.paid_count) * i.monthly_amount, 0);

  return (
    <div className="fade-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">카드 할부나 대출의 남은 회차와 금액을 추적해요.</p>
        <button
          onClick={() => setForm({ inst: null })}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white"
          style={{ backgroundImage: gradient }}
        >
          <Plus size={16} /> 추가
        </button>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {active.length > 0 && (
        <section className={`${card} grid grid-cols-2 gap-3`}>
          <div>
            <p className="text-xs text-neutral-500">매달 나가는 금액</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">{won(monthlySum)}</p>
          </div>
          <div>
            <p className="text-xs text-neutral-500">남은 총 금액</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">{won(remainSum)}</p>
          </div>
        </section>
      )}

      {items === null ? (
        <div className={`${card} py-12 text-center text-sm text-neutral-500`}>불러오는 중...</div>
      ) : items.length === 0 && !error ? (
        <div className={`${card} py-12 text-center text-neutral-500`}>
          <p className="text-3xl">🧾</p>
          <p className="mt-2 text-sm">등록한 할부·대출이 없어요</p>
        </div>
      ) : (
        items.map((i) => {
          const done = i.paid_count >= i.total_months;
          const due = instNextDue(i);
          const d = due ? daysUntil(due) : 0;
          return (
            <section key={i.id} className={card}>
              <div className="flex items-start gap-3">
                <Badge emoji={i.kind === "loan" ? "🏦" : "💳"} color="#a5b4fc" size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {i.name}
                    <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800">
                      {KIND[i.kind]}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                    매월 {i.day_of_month}일 · {won(i.monthly_amount)}
                  </p>
                </div>
                <button
                  onClick={() => setForm({ inst: i })}
                  aria-label="수정"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800"
                >
                  <Pencil size={17} />
                </button>
              </div>

              <p className="mt-4 text-sm font-semibold tabular-nums">
                {i.paid_count} / {i.total_months}회
                <span className="ml-2 font-normal text-neutral-500">
                  {done ? "" : `남은 ${won((i.total_months - i.paid_count) * i.monthly_amount)}`}
                </span>
              </p>
              <div className="mt-2">
                <ProgressBar value={i.paid_count} max={i.total_months} color={done ? "#22c55e" : "#6366f1"} />
              </div>

              {done ? (
                <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  🎉 모두 납부했어요
                </p>
              ) : (
                <>
                  {due && (
                    <p
                      className={`mt-3 rounded-xl px-3 py-2 text-sm ${
                        d < 0
                          ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
                          : "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                      }`}
                    >
                      다음 납부일 {due.getMonth() + 1}월 {due.getDate()}일 ·{" "}
                      {d < 0 ? `${-d}일 지났어요` : d === 0 ? "오늘이에요" : `${d}일 남았어요`}
                    </p>
                  )}
                  <button
                    onClick={() => pay(i)}
                    className="mt-3 h-11 w-full rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 dark:bg-neutral-800"
                  >
                    이번 회차 납부 완료
                  </button>
                </>
              )}
            </section>
          );
        })
      )}

      {form && (
        <InstForm
          key={form.inst?.id ?? "new"}
          inst={form.inst}
          cats={cats}
          onClose={() => setForm(null)}
          onSaved={() => {
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}