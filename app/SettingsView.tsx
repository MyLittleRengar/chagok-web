"use client";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Download, LogOut, Plus, Trash2 } from "lucide-react";
import { Badge, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { ColorPicker } from "./ColorPicker";
import { PASTEL } from "./colors";
import { Cat, TX_COLUMNS, Tx, emojiOf, pad, supabase } from "./lib";

type Rule = { id: string; keyword: string; category_id: string };

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h2 className="font-bold">{title}</h2>
      {desc && <p className="mt-1 text-sm text-neutral-500">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SettingsView({
  email,
  cats,
  onCatsChanged,
  onSignOut,
}: {
  email: string;
  cats: Cat[];
  onCatsChanged: () => void;
  onSignOut: () => void;
}) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(PASTEL[30]);
  const [newKind, setNewKind] = useState<"expense" | "income">("expense");
  const [kw, setKw] = useState("");
  const [kwCat, setKwCat] = useState("");
  const [msg, setMsg] = useState("");
  const [exporting, setExporting] = useState(false);

  // 기존 카테고리 색상 변경
  const [editing, setEditing] = useState<Cat | null>(null);
  const [editColor, setEditColor] = useState("#a0c4ff");
  const [editError, setEditError] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const loadRules = useCallback(async () => {
    const { data, error } = await supabase
      .from("category_rules")
      .select("id, keyword, category_id")
      .order("keyword");
    if (error) {
      console.error("규칙 오류:", error);
      return;
    }
    setRules((data ?? []) as Rule[]);
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const catName = new Map(cats.map((c) => [c.id, c.name]));

  const addCat = async () => {
    const name = newName.trim();
    if (!name) return;
    const { error } = await supabase.from("categories").insert({ name, color: newColor, kind: newKind });
    if (error) {
      setMsg(error.code === "23505" ? "이미 있는 이름이에요" : error.message);
      return;
    }
    setNewName("");
    setMsg("");
    onCatsChanged();
  };

  const openEdit = (c: Cat) => {
    setEditing(c);
    setEditColor(c.color ?? "#9ca3af");
    setEditError("");
  };

  const saveColor = async () => {
    if (!editing) return;
    setEditBusy(true);
    const { error } = await supabase
      .from("categories")
      .update({ color: editColor })
      .eq("id", editing.id);
    setEditBusy(false);
    if (error) {
      setEditError(error.message);
      return;
    }
    setEditing(null);
    setMsg("");
    onCatsChanged();
  };

  const delCat = async (c: Cat) => {
    if (
      !confirm(
        `'${c.name}' 카테고리를 삭제할까요?\n이 카테고리의 내역은 미분류가 되고, 관련 규칙도 함께 삭제돼요.`
      )
    )
      return;
    const { error } = await supabase.from("categories").delete().eq("id", c.id);
    if (error) {
      setMsg(error.message);
      return;
    }
    onCatsChanged();
    loadRules();
  };

  const addRule = async () => {
    const keyword = kw.trim();
    if (!keyword || !kwCat) {
      setMsg("키워드와 카테고리를 모두 선택해 주세요");
      return;
    }
    const { error } = await supabase
      .from("category_rules")
      .upsert({ keyword, category_id: kwCat }, { onConflict: "user_id,keyword" });
    if (error) {
      setMsg(error.message);
      return;
    }
    setKw("");
    setMsg("");
    loadRules();
  };

  const delRule = async (id: string) => {
    const { error } = await supabase.from("category_rules").delete().eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    loadRules();
  };

  const exportCsv = async () => {
    setExporting(true);
    const all: Tx[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("transactions")
        .select(TX_COLUMNS)
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false })
        .order("id")
        .range(from, from + 999);
      if (error || !data) {
        setMsg(error?.message ?? "내보내기에 실패했어요");
        setExporting(false);
        return;
      }
      all.push(...(data as unknown as Tx[]));
      if (data.length < 1000) break;
    }

    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const lines = [
      "날짜,시간,구분,가맹점,금액,카테고리,메모,출처,태그",
      ...all.map((t) => {
        const d = new Date(t.occurred_at);
        return [
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
          `${pad(d.getHours())}:${pad(d.getMinutes())}`,
          t.type === "income" ? "수입" : t.type === "transfer" ? "이체" : "지출",
          esc(t.merchant),
          t.amount,
          esc(catName.get(t.category_id ?? "") ?? ""),
          esc(t.memo ?? ""),
          t.source === "manual" ? "직접" : "알림",
          esc((t.tags ?? []).map((g) => `#${g}`).join(" ")),
        ].join(",");
      }),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const a = document.createElement("a");
    a.href = url;
    a.download = `차곡_내역_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
    setMsg(`${all.length}건을 내보냈어요`);
  };

  return (
    <div className="fade-in space-y-4">
      <section className={`${card} flex items-center gap-4`}>
        <div
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white"
          style={{ backgroundImage: gradient }}
        >
          {email.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-neutral-500">로그인 계정</p>
          <p className="truncate font-semibold">{email}</p>
        </div>
        <button
          onClick={onSignOut}
          className="flex h-10 items-center gap-1.5 rounded-full bg-neutral-100 px-4 text-sm font-medium active:bg-neutral-200 dark:bg-neutral-800"
        >
          <LogOut size={16} /> 로그아웃
        </button>
      </section>

      {msg && (
        <p className="rounded-2xl bg-indigo-50 px-4 py-3 text-sm text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
          {msg}
        </p>
      )}

      <Section title="카테고리 관리" desc="카테고리를 누르면 색상을 바꿀 수 있어요.">
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {cats.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2.5">
              <button
                onClick={() => openEdit(c)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={`${c.name} 색상 변경`}
              >
                <Badge emoji={emojiOf(c.name)} color={c.color ?? "#9ca3af"} size={36} />
                <span className="flex-1 truncate font-medium">
                  {c.name}
                  {c.kind === "income" && (
                    <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                      수입
                    </span>
                  )}
                </span>
                <span
                  className="h-6 w-6 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/15"
                  style={{ background: c.color ?? "#9ca3af" }}
                />
              </button>
              <button
                onClick={() => delCat(c)}
                aria-label={`${c.name} 삭제`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-4 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
          <p className="text-sm font-semibold">새 카테고리</p>
          <div className="flex items-center gap-3">
            <Badge emoji={emojiOf(newName.trim())} color={newColor} size={44} />
            <input
              className={inputCls.replace("bg-neutral-100", "bg-white")}
              placeholder="새 카테고리 이름"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800">
            {(["expense", "income"] as const).map((k) => (
              <button
                key={k}
                onClick={() => setNewKind(k)}
                className={`h-10 rounded-xl text-sm font-semibold transition ${
                  newKind === k ? "bg-white shadow-sm dark:bg-neutral-700" : "text-neutral-500"
                }`}
              >
                {k === "expense" ? "지출 카테고리" : "수입 카테고리"}
              </button>
            ))}
          </div>
          <ColorPicker value={newColor} onChange={setNewColor} />
          <button
            onClick={addCat}
            className={`${primaryBtn} flex w-full items-center justify-center gap-1.5`}
            style={{ backgroundImage: gradient }}
          >
            <Plus size={18} /> 카테고리 추가
          </button>
        </div>
      </Section>

      <Section
        title="자동 분류 규칙"
        desc="가맹점 이름에 키워드가 들어 있으면 해당 카테고리로 자동 분류돼요. 예) 스타벅스 → 카페"
      >
        {rules.length === 0 ? (
          <p className="py-2 text-sm text-neutral-500">아직 규칙이 없어요</p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{r.keyword}</span>
                <span className="shrink-0 text-neutral-400">→</span>
                <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-xs dark:bg-neutral-800">
                  {catName.get(r.category_id) ?? "?"}
                </span>
                <button
                  onClick={() => delRule(r.id)}
                  aria-label="규칙 삭제"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
          <input
            className={inputCls.replace("bg-neutral-100", "bg-white")}
            placeholder="키워드 (예: 스타벅스)"
            value={kw}
            onChange={(e) => setKw(e.target.value)}
          />
          <select
            className={inputCls.replace("bg-neutral-100", "bg-white")}
            value={kwCat}
            onChange={(e) => setKwCat(e.target.value)}
          >
            <option value="">카테고리 선택</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            onClick={addRule}
            className={`${primaryBtn} flex w-full items-center justify-center gap-1.5`}
            style={{ backgroundImage: gradient }}
          >
            <Plus size={18} /> 규칙 추가
          </button>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          규칙은 앞으로 들어오는 새 내역부터 적용돼요. 이미 있는 내역은 내역 탭에서 카테고리를 한 번 바꾸면 같은 가맹점의 미분류 건이 함께 정리돼요.
        </p>
      </Section>

      <Section title="데이터" desc="모든 내역을 엑셀에서 열 수 있는 CSV 파일로 저장해요.">
        <button
          onClick={exportCsv}
          disabled={exporting}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-100 font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          <Download size={18} /> {exporting ? "내보내는 중..." : "CSV로 내보내기"}
        </button>
      </Section>

      <p className="pb-4 text-center text-xs text-neutral-400">차곡 · 차곡차곡 쌓이는 가계부</p>

      {editing && (
        <Sheet title={`${editing.name} 색상`} onClose={() => setEditing(null)}>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Badge emoji={emojiOf(editing.name)} color={editColor} size={48} />
              <p className="font-semibold">{editing.name}</p>
            </div>
            <ColorPicker value={editColor} onChange={setEditColor} />
            {editError && <p className="text-sm text-red-500">{editError}</p>}
            <button
              onClick={saveColor}
              disabled={editBusy}
              className={`${primaryBtn} w-full`}
              style={{ backgroundImage: gradient }}
            >
              {editBusy ? "저장 중..." : "저장"}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}