import { supabase } from "./lib";

export const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export function pushSupported(): boolean {
    return (
        typeof window !== "undefined" &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window
    );
}

function toKey(b64: string): ArrayBuffer {
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    const buf = new ArrayBuffer(raw.length);
    const out = new Uint8Array(buf);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return buf;
}

// 서비스 워커가 아직 등록되지 않았으면 등록하고, 사용 준비가 될 때까지 기다림
async function registration(): Promise<ServiceWorkerRegistration> {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing) await navigator.serviceWorker.register("/sw.js");
    return navigator.serviceWorker.ready;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
    if (!pushSupported()) return null;
    const reg = await registration();
    return reg.pushManager.getSubscription();
}

/** 성공하면 null, 실패하면 안내 문구 */
export async function enablePush(): Promise<string | null> {
    if (!pushSupported()) return "이 브라우저는 웹 푸시를 지원하지 않아요";
    if (!VAPID_PUBLIC) return "푸시 키(NEXT_PUBLIC_VAPID_PUBLIC_KEY)가 설정되지 않았어요";
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return "알림 권한이 허용되지 않았어요";

    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC) });
    }
    const j = sub.toJSON();
    const p256dh = j.keys?.p256dh;
    const auth = j.keys?.auth;
    if (!j.endpoint || !p256dh || !auth) return "구독 정보를 읽지 못했어요";

    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return "로그인 정보를 확인하지 못했어요";
    const { error } = await supabase.from("push_subscriptions").upsert(
        { user_id: u.user.id, endpoint: j.endpoint, p256dh, auth, user_agent: navigator.userAgent.slice(0, 200) },
        { onConflict: "user_id,endpoint" }
    );
    return error ? error.message : null;
}

export async function disablePush(): Promise<string | null> {
    const sub = await currentSubscription();
    if (!sub) return null;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    return error ? error.message : null;
}