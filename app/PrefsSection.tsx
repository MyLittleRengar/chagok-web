"use client";
import { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { card } from "./ui";
import {
  ThemePref,
  deviceIsDark,
  getThemePref,
  isDarkApplied,
  setIdleMinutes,
  setThemePref,
} from "./prefs";

const THEMES = [
  { id: "system", label: "기기 설정", icon: Monitor },
  { id: "light", label: "라이트", icon: Sun },
  { id: "dark", label: "다크", icon: Moon },
] as const;

const IDLES = [
  { m: 0, label: "끔" },
  { m: 15, label: "15분" },
  { m: 30, label: "30분" },
  { m: 60, label: "1시간" },
];

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; icon?: React.ElementType }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="grid rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const Icon = o.icon;
        return (
          <button
            key={String(o.id)}
            onClick={() => onChange(o.id)}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
              value === o.id ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
            }`}
          >
            {Icon && <Icon size={16} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function PrefsSection({
  idleMin,
  onIdleChange,
}: {
  idleMin: number;
  onIdleChange: (m: number) => void;
}) {
  const [theme, setTheme] = useState<ThemePref>(() => getThemePref());
  const [applied, setApplied] = useState<boolean>(() => isDarkApplied());
  const [device] = useState<boolean>(() => deviceIsDark());

  return (
    <section className={card}>
      <h2 className="font-bold">화면과 보안</h2>

      <p className="mb-2 mt-4 text-sm text-neutral-500">테마</p>
      <Segmented
        options={THEMES.map((t) => ({ id: t.id, label: t.label, icon: t.icon }))}
        value={theme}
        onChange={(v) => {
          setTheme(v);
          setThemePref(v);
          setApplied(isDarkApplied());
        }}
      />
      <p className="mt-2 text-xs text-neutral-500">
        현재 화면: <b>{applied ? "다크" : "라이트"}</b> · 기기 설정: <b>{device ? "다크" : "라이트"}</b>
      </p>

      <p className="mb-2 mt-5 text-sm text-neutral-500">자동 로그아웃 (사용하지 않을 때)</p>
      <Segmented
        options={IDLES.map((i) => ({ id: i.m, label: i.label }))}
        value={idleMin}
        onChange={(m) => {
          setIdleMinutes(m);
          onIdleChange(m);
        }}
      />
      <p className="mt-3 text-xs text-neutral-500">
        공용 PC에서 쓰거나 폰을 자주 빌려줄 때 켜 두세요. 로그아웃하면 이 기기에 저장된
        오프라인용 데이터도 함께 지워져요.
      </p>
    </section>
  );
}