export type ThemePref = "system" | "light" | "dark";

const THEME_KEY = "theme";
const IDLE_KEY = "chagok:idle";
const LAST_KEY = "chagok:last";

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function deviceIsDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function isDarkApplied(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function applyTheme(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && deviceIsDark());
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

export function setThemePref(pref: ThemePref) {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* 무시 */
  }
  applyTheme(pref);
}

export function getIdleMinutes(): number {
  try {
    return Number(localStorage.getItem(IDLE_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function setIdleMinutes(m: number) {
  try {
    localStorage.setItem(IDLE_KEY, String(m));
  } catch {
    /* 무시 */
  }
  touchActive();
}

export function touchActive() {
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {
    /* 무시 */
  }
}

export function lastActive(): number {
  try {
    return Number(localStorage.getItem(LAST_KEY)) || Date.now();
  } catch {
    return Date.now();
  }
}

const MASK_KEY = "chagok:mask";

export function getMaskPref(): boolean {
  try {
    return localStorage.getItem(MASK_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMaskPref(v: boolean) {
  try {
    localStorage.setItem(MASK_KEY, v ? "1" : "0");
  } catch {
    /* 무시 */
  }
}

export type AccentId = "indigo" | "blue" | "emerald" | "rose" | "orange";

export const ACCENTS: { id: AccentId; label: string; color: string }[] = [
  { id: "indigo", label: "보라", color: "#6366f1" },
  { id: "blue", label: "파랑", color: "#3b82f6" },
  { id: "emerald", label: "초록", color: "#10b981" },
  { id: "rose", label: "핑크", color: "#f43f5e" },
  { id: "orange", label: "주황", color: "#f97316" },
];

const ACCENT_KEY = "accent";

export function getAccent(): AccentId {
  try {
    const v = localStorage.getItem(ACCENT_KEY);
    return ACCENTS.some((a) => a.id === v) ? (v as AccentId) : "indigo";
  } catch {
    return "indigo";
  }
}

export function setAccent(a: AccentId) {
  try {
    localStorage.setItem(ACCENT_KEY, a);
  } catch {
    /* 무시 */
  }
  if (a === "indigo") delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = a;
}

const SB_KEY = "chagok:sidebar";

export function getSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SB_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(v: boolean) {
  try {
    localStorage.setItem(SB_KEY, v ? "1" : "0");
  } catch {
    /* 무시 */
  }
}