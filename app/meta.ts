import { createContext, useContext } from "react";

export type PayKind = "credit" | "debit" | "cash" | "other";

export const PAY_KINDS: { id: PayKind; label: string; emoji: string; note: string }[] = [
  { id: "credit", label: "신용카드", emoji: "💳", note: "공제 대상 · 기본 15%" },
  { id: "debit", label: "체크카드", emoji: "🏧", note: "공제 대상 · 기본 30%" },
  { id: "cash", label: "현금영수증", emoji: "💵", note: "공제 대상 · 기본 30%" },
  { id: "other", label: "기타", emoji: "🔁", note: "공제 제외 (계좌이체 등)" },
];

export const payKind = (k: PayKind) => PAY_KINDS.find((x) => x.id === k) ?? PAY_KINDS[3];

export type PayMethod = {
  id: string;
  name: string;
  kind: PayKind;
  pay_day: number | null;
  cycle_start_day: number | null;
  pay_offset: number | null;
  match_prefix: string;
};

export type Member = { id: string; name: string; emoji: string };

export const MetaContext = createContext<{ methods: PayMethod[]; members: Member[] }>({
  methods: [],
  members: [],
});
export const useMeta = () => useContext(MetaContext);