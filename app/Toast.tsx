"use client";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

export type ToastData = { id: number; msg: string; undo?: () => void };

export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 lg:bottom-6 lg:pl-[var(--sbw,16rem)]">
      <div className="fade-in pointer-events-auto flex items-center gap-2 rounded-2xl bg-neutral-900 py-2 pl-4 pr-2 text-sm text-white shadow-xl dark:bg-neutral-100 dark:text-neutral-900">
        <span className="py-1">{toast.msg}</span>
        {toast.undo && (
          <button
            onClick={() => {
              toast.undo?.();
              onClose();
            }}
            className="flex h-9 items-center gap-1 rounded-xl px-3 font-semibold text-indigo-300 active:bg-white/10 dark:text-indigo-600"
          >
            <RotateCcw size={15} /> 실행 취소
          </button>
        )}
      </div>
    </div>
  );
}