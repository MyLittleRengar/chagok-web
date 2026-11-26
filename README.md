<div align="center">

<img src="public/icon-192.png" width="96" alt="차곡 로고" />

# 차곡

**차곡차곡 쌓이는 가계부**

카드 결제 알림을 자동으로 기록하는 웹 가계부 (PWA)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)

</div>

---

## 소개

차곡은 카드 결제 내역을 한곳에 모아 보고, 카테고리별로 정리하고, 예산을 관리하는 개인용 가계부 웹 앱입니다.
Supabase를 백엔드로 사용하며, 홈 화면에 설치해 앱처럼 쓸 수 있는 PWA로 동작합니다.

## 주요 기능

| 탭 | 기능 |
| --- | --- |
| 🏠 **홈** | 이번 달 총 지출, 일 평균·최다 카테고리·최대 지출 요약, 일별 지출 그래프 |
| 🧾 **내역** | 날짜별(오늘 / 어제 / 날짜) 그룹 목록, 전체·지출·수입·미분류 필터, 내역 추가·수정·삭제 |
| 📊 **통계** | 지난달 대비 증감, 최근 6개월 평균 지출, 카테고리별 지출 차트 |
| 💰 **예산** | 월 전체 예산과 카테고리별 예산 설정, 사용률 확인 |
| ⚙️ **설정** | 카테고리 추가·삭제(색상 지정), 자동 분류 규칙 관리, CSV 내보내기 |

### 자동 분류 학습

내역에 카테고리를 지정하면 해당 **가맹점 이름이 규칙으로 저장**되고,
같은 가맹점의 미분류 내역도 한 번에 같은 카테고리로 채워집니다.

### 그 밖의 특징

- 이메일·비밀번호 로그인 (Supabase Auth)
- 월 단위 이동 (이전 달 / 다음 달)
- 데스크톱 사이드바 + 모바일 하단 탭 반응형 레이아웃
- 엑셀에서 바로 열 수 있는 CSV 내보내기
- `http://192.168.x.x` 같은 비보안 로컬 환경에서도 동작하도록 UUID 직접 생성

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router), React 19 |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS 4 |
| 차트 | Recharts |
| 아이콘 | lucide-react |
| 백엔드 / 인증 | Supabase (PostgreSQL, Auth) |

## 프로젝트 구조

```
chagok-web/
├── app/
│   ├── page.tsx          # 메인 화면: 로그인, 탭 전환, 데이터 로딩
│   ├── layout.tsx        # 공통 레이아웃
│   ├── manifest.ts       # PWA 매니페스트
│   ├── lib.ts            # Supabase 클라이언트, 타입, 통계 계산, 유틸
│   ├── ui.tsx            # 공통 UI 컴포넌트
│   ├── HomeView.tsx      # 홈 탭
│   ├── TxView.tsx        # 내역 탭
│   ├── TxRow.tsx         # 내역 한 줄
│   ├── TxSheet.tsx       # 내역 추가·수정 시트
│   ├── StatsView.tsx     # 통계 탭
│   ├── BudgetView.tsx    # 예산 탭
│   ├── SettingsView.tsx  # 설정 탭
│   └── globals.css
└── public/               # 아이콘 (192 / 512 / maskable)
```

## 시작하기

### 1. 설치

```bash
git clone https://github.com/MyLittleRengar/chagok-web.git
cd chagok-web
npm install
```

### 2. 환경 변수

프로젝트 루트에 `.env.local` 파일을 만들고 Supabase 정보를 입력합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. 실행

```bash
npm run dev     # 개발 서버 (http://localhost:3000)
npm run build   # 프로덕션 빌드
npm run start   # 프로덕션 서버
```

## 데이터베이스

앱이 사용하는 Supabase 테이블은 다음과 같습니다.

| 테이블 | 용도 | 주요 컬럼 |
| --- | --- | --- |
| `transactions` | 거래 내역 | `id`, `amount`, `type`(expense / income), `merchant`, `category_id`, `occurred_at`, `memo`, `source`, `deleted_at` |
| `categories` | 카테고리 | `id`, `name`, `color` |
| `category_rules` | 자동 분류 규칙 | `user_id`, `keyword`, `category_id` (`user_id + keyword` 고유) |
| `budgets` | 예산 | `key`(`total` 또는 카테고리 ID), `amount` |

> 스키마 SQL은 저장소에 포함되어 있지 않습니다. 위 표는 코드에서 사용하는 컬럼 기준입니다.

## 기본 카테고리

🍚 식비 · ☕ 카페 · 🏪 편의점 · 🚇 교통 · 🛍️ 쇼핑 · 🏠 생활 · 💊 의료 · 🎬 문화/여가 · 📺 구독 · ✨ 기타
