const P = "chagok:data:";
const k = (uid: string, name: string) => `${P}${uid}:${name}`;

export function saveCache(uid: string, name: string, data: unknown) {
  try {
    localStorage.setItem(k(uid, name), JSON.stringify({ t: Date.now(), data }));
  } catch {
    /* 저장 공간이 부족하면 무시 */
  }
}

export function readCache<T>(uid: string, name: string): { t: number; data: T } | null {
  try {
    const raw = localStorage.getItem(k(uid, name));
    return raw ? (JSON.parse(raw) as { t: number; data: T }) : null;
  } catch {
    return null;
  }
}

// 로그아웃할 때 이 기기에 저장된 가계부 데이터를 모두 지움
export function clearCache() {
  try {
    const rm: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(P)) rm.push(key);
    }
    rm.forEach((key) => localStorage.removeItem(key));
  } catch {
    /* 무시 */
  }
}

// 인터넷이 끊겨서 생긴 오류인지 판별 (권한 오류 같은 진짜 오류와 구분)
export const isNetworkError = (msg: string) =>
  (typeof navigator !== "undefined" && !navigator.onLine) ||
  /fetch|network|load failed/i.test(msg);