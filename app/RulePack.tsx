"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { card, gradient, primaryBtn } from "./ui";
import { Cat, emojiOf, supabase } from "./lib";

const PACK: { cat: string; words: string }[] = [
  {
    cat: "식비",
    words:
      "배달의민족 요기요 쿠팡이츠 맥도날드 버거킹 롯데리아 맘스터치 KFC 서브웨이 파리바게뜨 뚜레쥬르 본죽 김밥천국 교촌치킨 BBQ 굽네치킨 도미노피자 피자헛 아웃백 빕스 한솥 이삭토스트 신전떡볶이 엽기떡볶이 마라탕 샤브 식당 치킨 족발 곱창 국밥 냉면 분식 한식 중식 일식 횟집 고깃집 돈까스 초밥",
  },
  {
    cat: "카페",
    words:
      "스타벅스 투썸플레이스 이디야 메가MGC 메가커피 컴포즈 빽다방 폴바셋 할리스 커피빈 매머드 더벤티 블루보틀 공차 설빙 커피 카페 베이커리",
  },
  { cat: "편의점", words: "GS25 세븐일레븐 이마트24 미니스톱 씨유 편의점" },
  {
    cat: "교통",
    words:
      "티머니 코레일 카카오T 카카오택시 택시 지하철 버스 주유소 SK에너지 GS칼텍스 S-OIL 에스오일 현대오일뱅크 하이패스 한국도로공사 타다 쏘카 그린카 따릉이 고속버스 KTX SRT 주차",
  },
  {
    cat: "쇼핑",
    words:
      "쿠팡 11번가 G마켓 지마켓 옥션 무신사 올리브영 다이소 위메프 티몬 알리익스프레스 테무 29CM 에이블리 지그재그 컬리 오늘의집 이케아 유니클로 현대백화점 롯데백화점 신세계 네이버쇼핑 아이디어스",
  },
  {
    cat: "생활",
    words: "이마트 홈플러스 롯데마트 코스트코 하나로마트 한국전력 도시가스 수도요금 SKT LG유플러스 관리비 세탁 미용실 헤어 네일 부동산",
  },
  { cat: "의료", words: "병원 의원 약국 치과 한의원 안과 피부과 정형외과 내과 소아과 건강보험" },
  {
    cat: "문화/여가",
    words: "CGV 메가박스 롯데시네마 영화 교보문고 예스24 알라딘 노래방 PC방 볼링 헬스 피트니스 골프 인터파크 티켓링크 에버랜드 롯데월드 스팀 닌텐도 플레이스테이션",
  },
  {
    cat: "구독",
    words: "넷플릭스 유튜브프리미엄 멜론 스포티파이 웨이브 티빙 디즈니플러스 왓챠 쿠팡와우 네이버플러스 밀리의서재 리디 윌라 ChatGPT OpenAI iCloud 어도비",
  },
].map((g) => ({ cat: g.cat, words: [...new Set(g.words.split(" "))].join(" ") }));

export function RulePack({ cats, onDone }: { cats: Cat[]; onDone: () => void }) {
  const [have, setHave] = useState<Set<string> | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [apply, setApply] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const catByName = useMemo(
    () => new Map(cats.filter((c) => c.kind !== "income").map((c) => [c.name, c])),
    [cats]
  );

  const loadHave = useCallback(async () => {
    const { data, error } = await supabase.from("category_rules").select("keyword");
    if (error) return setHave(new Set());
    setHave(new Set((data ?? []).map((r) => String(r.keyword).toLowerCase())));
  }, []);

  useEffect(() => {
    loadHave();
  }, [loadHave]);

  useEffect(() => {
    setPicked(new Set(PACK.filter((g) => catByName.has(g.cat)).map((g) => g.cat)));
  }, [catByName]);

  const groups = PACK.map((g) => {
    const words = g.words.split(" ");
    const fresh = have ? words.filter((w) => !have.has(w.toLowerCase())) : words;
    return { ...g, all: words.length, fresh, available: catByName.has(g.cat) };
  });
  const total = groups.filter((g) => picked.has(g.cat) && g.available).reduce((s, g) => s + g.fresh.length, 0);

  const toggle = (c: string) =>
    setPicked((prev) => {
      const n = new Set(prev);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });

  const install = async () => {
    const rows = groups
      .filter((g) => picked.has(g.cat) && g.available)
      .flatMap((g) => g.fresh.map((w) => ({ keyword: w, category_id: catByName.get(g.cat)!.id })));
    if (rows.length === 0) return;
    setBusy(true);
    setMsg(null);
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await supabase
        .from("category_rules")
        .upsert(rows.slice(i, i + 200), { onConflict: "user_id,keyword", ignoreDuplicates: true });
      if (error) {
        setBusy(false);
        return setMsg({ ok: false, text: error.message });
      }
    }
    let applied = 0;
    if (apply) {
      const { data, error } = await supabase.rpc("reapply_rules", { replace_existing: false });
      if (!error) applied = Number(data ?? 0);
    }
    setBusy(false);
    setMsg({
      ok: true,
      text: `규칙 ${rows.length}개를 설치했어요${apply ? ` · 미분류 내역 ${applied}건을 분류했어요` : ""}`,
    });
    await loadHave();
    onDone();
  };

  return (
    <section className={card}>
      <h2 className="font-bold">기본 분류 규칙 팩</h2>
      <p className="mt-1 text-sm text-neutral-500">
        자주 가는 가맹점 약 190개를 카테고리별 규칙으로 한 번에 설치해요. 이미 있는 규칙은 바꾸지 않아요.
      </p>

      {have === null ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
            {groups.map((g) => (
              <li key={g.cat}>
                <button
                  onClick={() => g.available && toggle(g.cat)}
                  disabled={!g.available}
                  className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-40"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                      picked.has(g.cat) && g.available
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-neutral-300 dark:border-neutral-600"
                    }`}
                  >
                    {picked.has(g.cat) && g.available && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="text-lg">{emojiOf(g.cat)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{g.cat}</span>
                    <span className="block truncate text-xs text-neutral-500">
                      {g.available ? g.words.split(" ").slice(0, 6).join(", ") + " …" : "이 이름의 카테고리가 없어요"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-neutral-500 tabular-nums">
                    새 규칙 {g.fresh.length}/{g.all}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <button onClick={() => setApply((v) => !v)} className="mt-3 flex items-center gap-2 text-sm">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${
                apply ? "border-indigo-600 bg-indigo-600 text-white" : "border-neutral-300 dark:border-neutral-600"
              }`}
            >
              {apply && <Check size={12} strokeWidth={3} />}
            </span>
            설치한 뒤 미분류 내역에 바로 적용
          </button>

          <button
            onClick={install}
            disabled={busy || total === 0}
            className={`${primaryBtn} mt-3 w-full`}
            style={{ backgroundImage: gradient }}
          >
            {busy ? "설치 중..." : total > 0 ? `규칙 ${total}개 설치` : "설치할 새 규칙이 없어요"}
          </button>
          {msg && (
            <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
          )}
        </>
      )}
    </section>
  );
}