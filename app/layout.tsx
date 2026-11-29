import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "./RegisterSW";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "차곡 · 차곡차곡 쌓이는 가계부",
  description: "카드 결제 알림을 자동으로 기록하는 가계부",
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "차곡", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#6366f1",
  viewportFit: "cover",
  colorScheme: "light dark",
};

// 화면이 그려지기 전에 저장된 테마를 적용 (깜빡임 방지)
const themeScript = `(function(){try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var a=localStorage.getItem('accent');if(a&&a!=='indigo'){r.dataset.accent=a;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}