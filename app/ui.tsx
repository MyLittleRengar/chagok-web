"use client";
import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";
import { badgeBg } from "./colors";

export const card =
  "rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(17,24,39,0.05)] " +
  "ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10";
export const inputCls =
  "h-12 w-full rounded-2xl bg-neutral-100 px-4 text-base outline-none ring-1 ring-transparent " +
  "focus:ring-indigo-500 dark:bg-neutral-800";
export const gradient = "linear-gradient(135deg,var(--ac1),var(--ac2) 55%,var(--ac3))";
export const primaryBtn = "h-12 rounded-2xl font-semibold text-white active:opacity-90 disabled:opacity-50";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill="url(#lg)" />
      <rect x="96" y="308" width="320" height="64" rx="32" fill="#fff" fillOpacity=".45" />
      <rect x="126" y="224" width="260" height="64" rx="32" fill="#fff" fillOpacity=".72" />
      <rect x="156" y="140" width="200" height="64" rx="32" fill="#fff" />
    </svg>
  );
}

export function Badge({ emoji, color, size = 44 }: { emoji: string; color: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl"
      style={{ width: size, height: size, background: badgeBg(color), fontSize: size * 0.45 }}
    >
      {emoji}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  color = "#6366f1",
}: {
  value: number;
  max: number;
  color?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const ratio = max > 0 ? value / max : 0;
  const base = color === "#6366f1" ? "var(--ac1)" : color;
  const fill = ratio > 1 ? "#ef4444" : ratio >= 0.8 ? "#f59e0b" : base;
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${pct}%`, background: fill }}
      />
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition ${active
          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
          : "bg-white text-neutral-600 ring-1 ring-black/5 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-white/10"
        }`}
    >
      {children}
    </button>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fade-in relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:pb-5 dark:bg-neutral-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}