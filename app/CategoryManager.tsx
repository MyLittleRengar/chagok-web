"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Badge, Sheet, card, gradient, inputCls, primaryBtn } from "./ui";
import { ColorPicker } from "./ColorPicker";
import { PASTEL } from "./colors";
import { Cat, builtinEmoji, emojiOf, supabase } from "./lib";

const EMOJIS = [
  "🍚","🍜","🍔","🍕","🥗","🍣","🥘","🍞","☕","🧋","🍺","🍰","🏪","🛒","🚇","🚌","🚕",
  "🚗","⛽","✈️","🛍️","👕","👟","💄","🏠","🛋️","💡","📱","💊","🏥","🦷","🎬","🎮","📚",
  "🎓","🏋️","⚽","🎁","💝","🐶","🐱","👶","📺","🎵","💼","💵","🏦","💰","🪙","✨",
];

const clip = (v: string): string | null => Array.from(v.trim()).slice(0, 2).join("") || null;

function EmojiPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => onChange(e)}
            className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${
              value === e ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-500/20" : "bg-neutral-100 dark:bg-neutral-800"
            }`}
          >
            {e}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className={`${inputCls} h-10`}
          placeholder="이모지 직접 입력"
          value={value ?? ""}
          onChange={(e) => onChange(clip(e.target.value))}
        />
        <button
          type="button"
          onClick={() => onChange(null)}
          className="h-10 shrink-0 rounded-xl bg-neutral-100 px-3 text-sm font-medium dark:bg-neutral-800"
        >
          기본값
        </button>
      </div>
    </div>
  );
}

export function CategoryManager({ cats, onChanged }: { cats: Cat[]; onChanged: () => void }) {
  const [msg, setMsg] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState<string | null>(null);
  const [newColor, setNewColor] = useState(PASTEL[30]);
  const [newKind, setNewKind] = useState<"expense" | "income">("expense");

  const [editing, setEditing] = useState<Cat | null>(null);
  const [eName, setEName] = useState("");
  const [eEmoji, setEEmoji] = useState<string | null>(null);
  const [eColor, setEColor] = useState("#a0c4ff");
  const [mergeTo, setMergeTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const kindOf = (c: Cat) => c.kind ?? "expense";
  const groups = [
    { kind: "expense" as const, title: "지출 카테고리", list: cats.filter((c) => kindOf(c) === "expense") },
    { kind: "income" as const, title: "수입 카테고리", list: cats.filter((c) => kindOf(c) === "income") },
  ];

  const move = async (c: Cat, d: number) => {
    const list = cats.filter((x) => kindOf(x) === kindOf(c));
    const i = list.findIndex((x) => x.id === c.id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    const updates = next
      .map((x, idx) => ({ id: x.id, order: idx + 1, old: x.sort_order }))
      .filter((u) => u.order !== u.old);
    const res = await Promise.all(
      updates.map((u) => supabase.from("categories").update({ sort_order: u.order }).eq("id", u.id))
    );
    const bad = res.find((r) => r.error);
    if (bad?.error) return setMsg(bad.error.message);
    setMsg("");
    onChanged();
  };

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    const max = Math.max(0, ...cats.filter((c) => kindOf(c) === newKind).map((c) => c.sort_order ?? 0));
    const { error } = await supabase
      .from("categories")
      .insert({ name, color: newColor, kind: newKind, emoji: newEmoji, sort_order: max + 1 });
    if (error) return setMsg(error.code === "23505" ? "이미 있는 이름이에요" : error.message);
    setNewName("");
    setNewEmoji(null);
    setMsg("");
    onChanged();
  };

  const open = (c: Cat) => {
    setEditing(c);
    setEName(c.name);
    setEEmoji(c.emoji ?? null);
    setEColor(c.color ?? "#9ca3af");
    setMergeTo("");
    setErr("");
  };

  const saveEdit = async () => {
    if (!editing) return;
    const name = eName.trim();
    if (!name) return setErr("이름을 입력해 주세요");
    setBusy(true);
    const { error } = await supabase
      .from("categories")
      .update({ name, emoji: eEmoji, color: eColor })
      .eq("id", editing.id);
    setBusy(false);
    if (error) return setErr(error.code === "23505" ? "이미 있는 이름이에요" : error.message);
    setEditing(null);
    onChanged();
  };

  const merge = async () => {
    if (!editing || !mergeTo) return;
    const target = cats.find((c) => c.id === mergeTo);
    if (
      !confirm(
        `'${editing.name}'을(를) '${target?.name}'(으)로 합칠까요?\n내역, 규칙, 예산이 모두 옮겨지고 '${editing.name}'은(는) 삭제돼요.`
      )
    )
      return;
    setBusy(true);
    const { error } = await supabase.rpc("merge_categories", { from_id: editing.id, into_id: mergeTo });
    setBusy(false);
    if (error) return setErr(error.message);
    setEditing(null);
    onChanged();
  };

  const del = async (c: Cat) => {
    if (
      !confirm(
        `'${c.name}' 카테고리를 삭제할까요?\n이 카테고리의 내역은 미분류가 되고, 관련 규칙도 함께 삭제돼요.`
      )
    )
      return;
    const { error } = await supabase.from("categories").delete().eq("id", c.id);
    if (error) return setMsg(error.message);
    onChanged();
  };

  const arrow =
    "flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-neutral-100 disabled:opacity-30 dark:active:bg-neutral-800";

  return (
    <section className={card}>
      <h2 className="font-bold">카테고리 관리</h2>
      <p className="mt-1 text-sm text-neutral-500">
        눌러서 이름·이모지·색상을 바꾸거나 다른 카테고리와 합칠 수 있어요.
      </p>
      {msg && <p className="mt-2 text-sm text-red-500">{msg}</p>}

      {groups.map((g) => (
        <div key={g.kind} className="mt-4">
          <p className="text-xs font-semibold text-neutral-500">{g.title}</p>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {g.list.map((c, i) => (
              <li key={c.id} className="flex items-center gap-1 py-2">
                <button
                  onClick={() => open(c)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  aria-label={`${c.name} 편집`}
                >
                  <Badge emoji={emojiOf(c.name)} color={c.color ?? "#9ca3af"} size={36} />
                  <span className="flex-1 truncate font-medium">{c.name}</span>
                  <span
                    className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/15"
                    style={{ background: c.color ?? "#9ca3af" }}
                  />
                </button>
                <button className={arrow} disabled={i === 0} onClick={() => move(c, -1)} aria-label="위로">
                  <ArrowUp size={16} />
                </button>
                <button
                  className={arrow}
                  disabled={i === g.list.length - 1}
                  onClick={() => move(c, 1)}
                  aria-label="아래로"
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  onClick={() => del(c)}
                  aria-label={`${c.name} 삭제`}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
                >
                  <Trash2 size={17} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className="mt-5 space-y-4 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
        <p className="text-sm font-semibold">새 카테고리</p>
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
        <div className="flex items-center gap-3">
          <Badge emoji={newEmoji ?? builtinEmoji(newName.trim())} color={newColor} size={44} />
          <input
            className={inputCls.replace("bg-neutral-100", "bg-white")}
            placeholder="새 카테고리 이름"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </div>
        <EmojiPicker value={newEmoji} onChange={setNewEmoji} />
        <ColorPicker value={newColor} onChange={setNewColor} />
        <button
          onClick={add}
          className={`${primaryBtn} flex w-full items-center justify-center gap-1.5`}
          style={{ backgroundImage: gradient }}
        >
          <Plus size={18} /> 카테고리 추가
        </button>
      </div>

      {editing && (
        <Sheet title="카테고리 편집" onClose={() => setEditing(null)}>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Badge emoji={eEmoji ?? builtinEmoji(eName.trim())} color={eColor} size={48} />
              <input className={inputCls} value={eName} onChange={(e) => setEName(e.target.value)} />
            </div>
            <EmojiPicker value={eEmoji} onChange={setEEmoji} />
            <ColorPicker value={eColor} onChange={setEColor} />

            <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
              <p className="text-sm font-semibold">다른 카테고리와 합치기</p>
              <p className="mt-1 text-xs text-neutral-500">
                이 카테고리의 내역·규칙·예산이 선택한 카테고리로 옮겨지고, 이 카테고리는 삭제돼요.
              </p>
              <select className={`${inputCls} mt-2`} value={mergeTo} onChange={(e) => setMergeTo(e.target.value)}>
                <option value="">합칠 카테고리 선택</option>
                {cats
                  .filter((c) => c.id !== editing.id && kindOf(c) === kindOf(editing))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <button
                onClick={merge}
                disabled={!mergeTo || busy}
                className="mt-2 h-11 w-full rounded-2xl bg-neutral-200 text-sm font-semibold active:bg-neutral-300 disabled:opacity-40 dark:bg-neutral-700"
              >
                선택한 카테고리로 합치기
              </button>
            </div>

            {err && <p className="text-sm text-red-500">{err}</p>}
            <button
              onClick={saveEdit}
              disabled={busy}
              className={`${primaryBtn} w-full`}
              style={{ backgroundImage: gradient }}
            >
              {busy ? "저장 중..." : "저장"}
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}