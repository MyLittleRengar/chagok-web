export type AccKind = "bank" | "cash" | "invest" | "other" | "card" | "loan";

export const KINDS: { id: AccKind; label: string; emoji: string; liability: boolean; color: string }[] = [
  { id: "bank", label: "은행 계좌", emoji: "🏦", liability: false, color: "#3b82f6" },
  { id: "cash", label: "현금", emoji: "💵", liability: false, color: "#22c55e" },
  { id: "invest", label: "투자·연금", emoji: "📈", liability: false, color: "#8b5cf6" },
  { id: "other", label: "기타 자산", emoji: "💎", liability: false, color: "#14b8a6" },
  { id: "card", label: "카드 미결제", emoji: "💳", liability: true, color: "#f97316" },
  { id: "loan", label: "대출", emoji: "🏠", liability: true, color: "#ef4444" },
];

export const kindInfo = (k: AccKind) => KINDS.find((x) => x.id === k) ?? KINDS[0];

export type Account = { id: string; name: string; kind: AccKind; balance: number; emoji: string };
export type Snap = { account_id: string; snap_date: string; balance: number };

// 날짜(YYYY-MM-DD) 시점의 자산·부채. 계정별로 그 날짜 이전의 마지막 기록을 사용
export function netAt(accounts: Account[], snaps: Map<string, Snap[]>, date: string) {
  let assets = 0;
  let debts = 0;
  for (const a of accounts) {
    const list = snaps.get(a.id);
    if (!list) continue;
    let v: number | null = null;
    for (const s of list) {
      if (s.snap_date <= date) v = s.balance;
      else break;
    }
    if (v === null) continue;
    if (kindInfo(a.kind).liability) debts += v;
    else assets += v;
  }
  return { assets, debts, net: assets - debts };
}