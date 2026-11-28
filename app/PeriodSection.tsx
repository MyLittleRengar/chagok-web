"use client";
import { useState } from "react";
import { card } from "./ui";
import { currentYM, rangeText } from "./period";

export function PeriodSection({
  startDay,
  onChange,
}: {
  startDay: number;
  onChange: (d: number) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = async (d: number) => {
    if (d === startDay || busy) return;
    setBusy(true);
    setMsg("");
    const err = await onChange(d);
    setBusy(false);
    if (err) setMsg(err);
  };

  const cur = currentYM(startDay);
  const range = rangeText(cur, startDay);

  return (
    <section className={card}>
      <h2 className="font-bold">월 시작일</h2>
      <p className="mt-1 text-sm text-neutral-500">
        월급일처럼 한 달의 시작으로 삼을 날짜를 골라요. 통계, 예산, 앱의 기간이 모두 이 기준으로 바뀌어요.
      </p>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
          <button
            key={d}
            disabled={busy}
            onClick={() => pick(d)}
            className={`h-10 rounded-xl text-sm font-semibold tabular-nums transition disabled:opacity-50 ${
              d === startDay
                ? "bg-indigo-600 text-white"
                : "bg-neutral-100 text-neutral-600 active:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
            }`}
          >
            {d}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm">
        현재 기간:{" "}
        <b>
          {cur.y}년 {cur.m + 1}월
        </b>
        {range && <span className="text-neutral-500"> ({range})</span>}
      </p>
      <p className="mt-1 text-xs text-neutral-500">
        {startDay === 1
          ? "1일이면 일반 달력 기준이에요."
          : `${startDay}일 ~ 다음 달 ${startDay - 1}일이 한 달이에요.`}{" "}
        1~28일 중에서 고를 수 있어요.
      </p>
      {msg && <p className="mt-2 text-sm text-red-500">{msg}</p>}
    </section>
  );
}