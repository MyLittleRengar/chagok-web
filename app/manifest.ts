import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "차곡 · 차곡차곡 쌓이는 가계부",
    short_name: "차곡",
    description: "카드 결제 알림을 자동으로 기록하는 가계부",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7fb",
    theme_color: "#6366f1",
    lang: "ko",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}