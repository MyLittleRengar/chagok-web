"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { card, gradient, inputCls, primaryBtn } from "./ui";
import { supabase } from "./lib";
import { Member } from "./meta";

const EMOJIS = ["🙂", "👩", "👨", "🧒", "👶", "👴", "👵", "🐶"];

export function MembersSection({ members, onChanged }: { members: Member[]; onChanged: () => void }) {
    const [name, setName] = useState("");
    const [emoji, setEmoji] = useState("🙂");
    const [err, setErr] = useState("");

    const add = async () => {
        const n = name.trim();
        if (!n) return setErr("이름을 입력해 주세요");
        const { error } = await supabase.from("members").insert({ name: n, emoji });
        if (error) return setErr(error.message);
        setName("");
        setErr("");
        onChanged();
    };

    const remove = async (m: Member) => {
        if (!window.confirm(`'${m.name}'을(를) 삭제할까요? 이 멤버로 지정된 내역은 미지정이 돼요.`)) return;
        const { error } = await supabase.from("members").delete().eq("id", m.id);
        if (error) return setErr(error.message);
        onChanged();
    };

    return (
        <section className={card}>
            <h2 className="font-bold">멤버</h2>
            <p className="mt-1 text-sm text-neutral-500">
                내역마다 &lsquo;누가 썼는지&rsquo; 지정하고, 통계 → 분석에서 멤버별 지출을 봐요.
            </p>
            {members.length > 0 && (
                <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
                    {members.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 py-2.5">
                            <span className="text-xl">{m.emoji}</span>
                            <span className="flex-1 font-medium">{m.name}</span>
                            <button
                                onClick={() => remove(m)}
                                aria-label={`${m.name} 삭제`}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 active:bg-red-50 active:text-red-500"
                            >
                                <Trash2 size={17} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="mt-3 space-y-3 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <div className="flex flex-wrap gap-2">
                    {EMOJIS.map((e) => (
                        <button
                            key={e}
                            onClick={() => setEmoji(e)}
                            className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${emoji === e
                                    ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-500/20"
                                    : "bg-neutral-100 dark:bg-neutral-800"
                                }`}
                        >
                            {e}
                        </button>
                    ))}
                </div>
                <input
                    className={inputCls.replace("bg-neutral-100", "bg-white")}
                    placeholder="이름 (예: 나, 배우자, 첫째)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <button onClick={add} className={`${primaryBtn} w-full`} style={{ backgroundImage: gradient }}>
                    멤버 추가
                </button>
            </div>
            {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
        </section>
    );
}