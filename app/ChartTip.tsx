"use client";
import { won } from "./lib";

type Entry = {
  name?: string | number;
  dataKey?: string | number;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
};

export function ChartTip({
  active,
  payload,
  label,
  names,
  title,
  zeroText,
}: {
  active?: boolean;
  payload?: ReadonlyArray<Entry>;
  label?: string | number;
  names?: Record<string, string>;
  title?: (label: string | number | undefined, row: Record<string, unknown> | undefined) => string;
  zeroText?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const head = title ? title(label, payload[0].payload) : String(label ?? "");

  return (
    <div className="rounded-xl bg-neutral-900 px-3 py-2 text-sm text-white shadow-lg dark:bg-white dark:text-neutral-900">
      <p className="mb-1 text-xs opacity-70">{head}</p>
      {payload.map((p, i) => {
        if (p.value === null || p.value === undefined) return null;
        const v = Number(p.value ?? 0);
        const key = String(p.dataKey ?? p.name ?? i);
        const name = names?.[key];
        return (
          <p key={key} className="flex items-center gap-2 font-semibold tabular-nums">
            <i
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ background: p.color || "#818cf8" }}
            />
            {name && <span className="font-normal opacity-80">{name}</span>}
            {v === 0 && zeroText ? zeroText : won(v)}
          </p>
        );
      })}
    </div>
  );
}