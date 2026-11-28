export type HomeCardId = "insight" | "mini" | "category" | "daily" | "note" | "recent";

export const HOME_CARDS: { id: HomeCardId; label: string; desc: string }[] = [
  { id: "insight", label: "이번 달 한눈에", desc: "지출 분석 문구" },
  { id: "mini", label: "요약 통계", desc: "일 평균, 최다 카테고리, 최대 지출" },
  { id: "category", label: "카테고리", desc: "도넛 차트와 카테고리별 지출" },
  { id: "daily", label: "일별 지출", desc: "막대 차트" },
  { id: "note", label: "월간 회고", desc: "이번 기간 메모" },
  { id: "recent", label: "최근 내역", desc: "최근 거래 목록" },
];

export type HomeLayout = { order: HomeCardId[]; hidden: HomeCardId[] };

const IDS = HOME_CARDS.map((c) => c.id);
const KEY = "chagok:homeCards";

export const defaultLayout: HomeLayout = { order: IDS, hidden: [] };

const valid = (id: unknown): id is HomeCardId => IDS.includes(id as HomeCardId);

export function loadLayout(): HomeLayout {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultLayout;
    const p = JSON.parse(raw) as Partial<HomeLayout>;
    const order = [...new Set((p.order ?? []).filter(valid))];
    for (const id of IDS) if (!order.includes(id)) order.push(id);
    const hidden = [...new Set((p.hidden ?? []).filter(valid))];
    return { order, hidden };
  } catch {
    return defaultLayout;
  }
}

export function saveLayout(l: HomeLayout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(l));
  } catch {
    /* 무시 */
  }
}