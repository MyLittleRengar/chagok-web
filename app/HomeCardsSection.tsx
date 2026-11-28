"use client";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";
import { card } from "./ui";
import { HOME_CARDS, HomeLayout, defaultLayout } from "./homecards";

export function HomeCardsSection({
  layout,
  onChange,
}: {
  layout: HomeLayout;
  onChange: (l: HomeLayout) => void;
}) {
  const info = new Map(HOME_CARDS.map((c) => [c.id, c]));

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= layout.order.length) return;
    const order = [...layout.order];
    [order[i], order[j]] = [order[j], order[i]];
    onChange({ ...layout, order });
  };

  const toggle = (id: string) => {
    const hidden = layout.hidden.includes(id as never)
      ? layout.hidden.filter((h) => h !== id)
      : [...layout.hidden, id as never];
    onChange({ ...layout, hidden });
  };

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <section className={card}>
      <h2 className="font-bold">홈 화면 카드</h2>
      <p className="mt-1 text-sm text-neutral-500">홈에 보일 카드와 순서를 정해요. 이 기기에 저장돼요.</p>
      <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
        {layout.order.map((id, i) => {
          const c = info.get(id);
          const off = layout.hidden.includes(id);
          return (
            <li key={id} className="flex items-center gap-1 py-2">
              <div className={`min-w-0 flex-1 ${off ? "opacity-40" : ""}`}>
                <p className="truncate font-medium">{c?.label}</p>
                <p className="truncate text-xs text-neutral-500">{c?.desc}</p>
              </div>
              <button className={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="위로">
                <ArrowUp size={17} />
              </button>
              <button
                className={btn}
                disabled={i === layout.order.length - 1}
                onClick={() => move(i, 1)}
                aria-label="아래로"
              >
                <ArrowDown size={17} />
              </button>
              <button className={btn} onClick={() => toggle(id)} aria-label={off ? "보이기" : "숨기기"}>
                {off ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => onChange(defaultLayout)}
        className="mt-3 h-10 w-full rounded-xl bg-neutral-100 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
      >
        기본값으로 되돌리기
      </button>
    </section>
  );
}