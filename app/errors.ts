import { supabase } from "./lib";

let installed = false;
let sent = 0;
const seen = new Set<string>();
const IGNORE = /ResizeObserver|Failed to fetch|Load failed|NetworkError|AbortError|Script error/i;

function report(message: string, detail: string) {
  if (!message || IGNORE.test(message)) return;
  const key = message.slice(0, 120);
  if (seen.has(key) || sent >= 20) return; // 같은 오류와 폭주는 걸러냄
  seen.add(key);
  sent++;
  supabase
    .from("error_log")
    .insert({ source: "web", message: message.slice(0, 500), detail: detail.slice(0, 2000) })
    .then(() => {});
}

export function installErrorCapture() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => {
    report(e.message, `${e.filename}:${e.lineno}:${e.colno}\n${e.error?.stack ?? ""}`);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason as { message?: string; stack?: string } | string | undefined;
    if (typeof r === "string") report(r, "");
    else report(r?.message ?? "처리되지 않은 약속 오류", r?.stack ?? "");
  });
}