"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import { card } from "./ui";
import { ACCENTS, AccentId, getAccent, setAccent } from "./prefs";

export function AccentSection() {
  const [cur, setCur] = useState<AccentId>(() => getAccent());
  return (
    <section className={card}>
      <h2 className="font-bold">강조 색상</h2>
      <p className="mt-1 text-sm text-neutral-500">버튼, 카드, 차트에 쓰이는 대표 색을 골라요.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            onClick={() => {
              setCur(a.id);
              setAccent(a.id);
            }}
            className="flex flex-col items-center gap-1.5"
            aria-label={a.label}
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-full text-white ${
                cur === a.id
                  ? "ring-2 ring-neutral-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-neutral-900"
                  : ""
              }`}
              style={{ background: a.color }}
            >
              {cur === a.id && <Check size={20} strokeWidth={3} />}
            </span>
            <span className="text-xs text-neutral-500">{a.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}