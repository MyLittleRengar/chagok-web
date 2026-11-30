"use client";
import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Chip, Sheet, gradient, inputCls, primaryBtn } from "./ui";
import {
  Custom,
  DateRange,
  MAX_CUSTOM_DAYS,
  RangeMode,
  addDays,
  dayStart,
  diffDays,
  parseDate,
  toDateStr,
} from "./range";

export type RangeSel = { mode: RangeMode; custom?: Custom };

export function RangeBar({
  range,
  canNext,
  onMove,
  onOpen,
}: {
  range: DateRange;
  canNext: boolean;
  onMove: (d: number) => void;
  onOpen: () => void;
}) {
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";
  return (
    <div className="flex items-center rounded-full bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
      <button className={btn} onClick={() => onMove(-1)} aria-label="이전 기간">
        <ChevronLeft size={18} />
      </button>
      <button
        onClick={onOpen}
        aria-label="기간 선택"
        className="flex min-w-24 flex-col items-center px-1 leading-tight"
      >
        <span className="flex items-center gap-1 text-sm font-semibold tabular-nums">
          {range.label}
          <ChevronDown size={13} className="text-neutral-400" />
        </span>
        {range.sub && <span className="text-[10px] text-neutral-500">{range.sub}</span>}
      </button>
      <button className={btn} disabled={!canNext} onClick={() => onMove(1)} aria-label="다음 기간">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

const MODES: { id: RangeMode; label: string }[] = [
  { id: "month", label: "월" },
  { id: "week", label: "주" },
  { id: "quarter", label: "분기" },
  { id: "custom", label: "직접 지정" },
];

export function RangeSheet({
  range,
  onClose,
  onApply,
}: {
  range: DateRange;
  onClose: () => void;
  onApply: (sel: RangeSel) => void;
}) {
  const [showCustom, setShowCustom] = useState(range.mode === "custom");
  const [from, setFrom] = useState(() =>
    range.mode === "custom" ? toDateStr(range.start) : toDateStr(addDays(dayStart(new Date()), -29))
  );
  const [to, setTo] = useState(() =>
    range.mode === "custom" ? toDateStr(addDays(range.end, -1)) : toDateStr(dayStart(new Date()))
  );
  const [err, setErr] = useState("");

  const pickMode = (m: RangeMode) => {
    if (m === "custom") return setShowCustom(true);
    if (m !== range.mode) onApply({ mode: m });
    onClose();
  };

  const preset = (key: "7" | "30" | "90" | "year" | "last") => {
    const today = dayStart(new Date());
    let f = today;
    let t = today;
    if (key === "year") f = new Date(today.getFullYear(), 0, 1);
    else if (key === "last") {
      f = new Date(today.getFullYear() - 1, 0, 1);
      t = new Date(today.getFullYear() - 1, 11, 31);
    } else f = addDays(today, -(Number(key) - 1));
    setFrom(toDateStr(f));
    setTo(toDateStr(t));
    setErr("");
  };

  const apply = () => {
    const f = parseDate(from);
    const t = parseDate(to);
    if (!f || !t) return setErr("날짜를 선택해 주세요");
    if (t < f) return setErr("종료일이 시작일보다 빠를 수 없어요");
    if (diffDays(f, t) + 1 > MAX_CUSTOM_DAYS) return setErr(`최대 ${MAX_CUSTOM_DAYS}일까지 지정할 수 있어요`);
    onApply({ mode: "custom", custom: { from, to } });
    onClose();
  };

  return (
    <Sheet title="기간 선택" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <Chip
              key={m.id}
              active={m.id === "custom" ? showCustom : !showCustom && range.mode === m.id}
              onClick={() => pickMode(m.id)}
            >
              {m.label}
            </Chip>
          ))}
        </div>

        {showCustom && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["7", "최근 7일"],
                  ["30", "최근 30일"],
                  ["90", "최근 90일"],
                  ["year", "올해"],
                  ["last", "작년"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => preset(k)}
                  className="h-9 rounded-full bg-neutral-100 px-3 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1 px-1 text-xs text-neutral-500">시작일</p>
                <input className={inputCls} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <p className="mb-1 px-1 text-xs text-neutral-500">종료일</p>
                <input className={inputCls} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
            {err && <p className="text-sm text-red-500">{err}</p>}
            <button onClick={apply} className={`${primaryBtn} w-full`} style={{ backgroundImage: gradient }}>
              이 기간으로 보기
            </button>
          </div>
        )}

        <p className="text-xs text-neutral-500">
          예산, 달력, 연간·분석·결산은 월 단위로만 볼 수 있어요. 홈, 내역, 통계의 기간 화면에서 자유롭게 고를 수 있어요.
        </p>
      </div>
    </Sheet>
  );
}