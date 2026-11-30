"use client";
import { Sheet, card } from "./ui";

const LIST: [string, string][] = [
  ["N", "내역 추가"],
  ["/", "내역 검색"],
  ["← →", "이전·다음 달"],
  ["1 ~ 6", "홈·내역·통계·계획·자산·설정 이동"],
  ["?", "단축키 도움말"],
];

function Keys() {
  return (
    <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
      {LIST.map(([k, d]) => (
        <li key={k} className="flex items-center gap-3 py-2.5 text-sm">
          <kbd className="min-w-14 rounded-lg bg-neutral-100 px-2 py-1 text-center font-mono text-xs font-semibold dark:bg-neutral-800">
            {k}
          </kbd>
          <span>{d}</span>
        </li>
      ))}
    </ul>
  );
}

export function ShortcutsSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="단축키" onClose={onClose}>
      <Keys />
    </Sheet>
  );
}

export function ShortcutsCard() {
  return (
    <section className={`${card} hidden lg:block`}>
      <h2 className="font-bold">PC 단축키</h2>
      <p className="mb-2 mt-1 text-sm text-neutral-500">입력창에 커서가 없을 때 쓸 수 있어요.</p>
      <Keys />
    </section>
  );
}