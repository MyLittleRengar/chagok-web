"use client";
import { useCallback, useEffect, useState } from "react";
import { Laptop, Smartphone } from "lucide-react";
import { card } from "./ui";
import { supabase } from "./lib";

type Sess = {
  id: string;
  created_at: string;
  updated_at: string;
  user_agent: string | null;
  ip: string | null;
  is_current: boolean;
};

function parseUA(ua: string | null): { name: string; mobile: boolean } {
  const s = ua ?? "";
  if (/ktor|okhttp/i.test(s)) return { name: "차곡 앱 (안드로이드)", mobile: true };
  const os = /Windows/.test(s)
    ? "Windows"
    : /Android/.test(s)
      ? "Android"
      : /iPhone|iPad|iOS/.test(s)
        ? "iOS"
        : /Mac OS X|Macintosh/.test(s)
          ? "macOS"
          : /Linux/.test(s)
            ? "Linux"
            : "";
  const br = /Edg\//.test(s)
    ? "Edge"
    : /OPR\/|Opera/.test(s)
      ? "Opera"
      : /SamsungBrowser/.test(s)
        ? "삼성 인터넷"
        : /Chrome\//.test(s)
          ? "Chrome"
          : /Firefox\//.test(s)
            ? "Firefox"
            : /Safari\//.test(s)
              ? "Safari"
              : "";
  const name = [br, os].filter(Boolean).join(" · ") || "알 수 없는 기기";
  return { name, mobile: /Android|iPhone|iPad|Mobile/.test(s) };
}

function ago(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

export function SessionsSection() {
  const [list, setList] = useState<Sess[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_sessions");
    if (error) {
      setList([]);
      setMsg({ ok: false, text: "불러오지 못했어요. 온라인 상태에서 다시 열어 주세요." });
      return;
    }
    setMsg(null);
    setList((data ?? []) as Sess[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const others = async () => {
    if (!window.confirm("지금 쓰는 기기를 뺀 모든 기기에서 로그아웃할까요?")) return;
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: "다른 기기를 모두 로그아웃했어요" });
    load();
  };

  const hasOthers = (list ?? []).some((s) => !s.is_current);

  return (
    <section className={card}>
      <h2 className="font-bold">로그인된 기기</h2>
      <p className="mt-1 text-sm text-neutral-500">지금 내 계정에 로그인되어 있는 브라우저와 앱이에요.</p>
      {msg && (
        <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</p>
      )}
      {list === null ? (
        <p className="py-6 text-center text-sm text-neutral-500">불러오는 중...</p>
      ) : list.length === 0 ? null : (
        <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
          {list.map((s) => {
            const u = parseUA(s.user_agent);
            const Icon = u.mobile ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-neutral-800">
                  <Icon size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {u.name}
                    {s.is_current && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        현재 기기
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-neutral-500">
                    마지막 사용 {ago(s.updated_at)}
                    {s.ip ? ` · ${s.ip}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {hasOthers && (
        <button
          onClick={others}
          disabled={busy}
          className="mt-3 h-11 w-full rounded-2xl bg-neutral-100 text-sm font-semibold active:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800"
        >
          다른 기기 모두 로그아웃
        </button>
      )}
    </section>
  );
}