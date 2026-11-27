"use client";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { PASTEL, VIVID, isLight, normalizeHex } from "./colors";
import { inputCls } from "./ui";

function Swatch({
  color,
  selected,
  onPick,
}: {
  color: string;
  selected: boolean;
  onPick: (c: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(color)}
      aria-label={`색상 ${color}`}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition active:scale-90 ${
        selected
          ? "ring-2 ring-neutral-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-neutral-900"
          : "ring-1 ring-black/10 dark:ring-white/15"
      }`}
      style={{ background: color }}
    >
      {selected && (
        <Check
          size={16}
          strokeWidth={3}
          className={isLight(color) ? "text-neutral-800" : "text-white"}
        />
      )}
    </button>
  );
}

export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (c: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null); // 입력 중인 글자
  const current = normalizeHex(value) ?? "#a0c4ff";
  const same = (c: string) => c.toLowerCase() === current;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span
          className="h-11 w-11 shrink-0 rounded-2xl ring-1 ring-black/10 dark:ring-white/15"
          style={{ background: current }}
        />
        <input
          className={`${inputCls} h-11 font-mono uppercase`}
          value={draft ?? current.toUpperCase()}
          maxLength={7}
          placeholder="#RRGGBB"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            const n = normalizeHex(v);
            if (n) onChange(n);
          }}
          onBlur={() => setDraft(null)}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-neutral-500">파스텔</p>
        <div className="flex flex-wrap gap-2.5">
          {PASTEL.map((c) => (
            <Swatch key={c} color={c} selected={same(c)} onPick={onChange} />
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-neutral-500">선명한 색</p>
        <div className="flex flex-wrap gap-2.5">
          {VIVID.map((c) => (
            <Swatch key={c} color={c} selected={same(c)} onPick={onChange} />
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-neutral-500">직접 고르기</p>
        <div className="flex items-center gap-3">
          <label
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full ring-1 ring-black/10 dark:ring-white/15"
            style={{
              background:
                "conic-gradient(#ff8a8a, #ffd36b, #8be28b, #6bd6ff, #8b9bff, #d38bff, #ff8a8a)",
            }}
          >
            <Plus size={16} strokeWidth={3} className="text-white drop-shadow" />
            <input
              type="color"
              value={current}
              onChange={(e) => onChange(e.target.value.toLowerCase())}
              aria-label="원하는 색상 직접 고르기"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <span className="text-xs text-neutral-500">눌러서 원하는 색을 직접 골라요</span>
        </div>
      </div>
    </div>
  );
}