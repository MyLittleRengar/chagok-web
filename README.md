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

차곡은 카드 결제 내역을 한곳에 모아 카테고리별로 정리하고, 예산·자산·저축 목표까지 관리하는 개인용 가계부 웹 앱입니다.
Supabase를 백엔드로 사용하며, 홈 화면에 설치해 앱처럼 쓸 수 있는 PWA로 동작합니다.
안드로이드 앱 [chagok-app](https://github.com/MyLittleRengar/chagok-app)과 같은 데이터베이스를 함께 씁니다. 2단계 인증 등록, 예산 이월·이번 달 조정, 자산 계정 추가, 백업 복원은 웹에서 합니다.

## 주요 기능

| 탭 | 기능 |
| --- | --- |
| 🏠 **홈** | 오늘 쓸 수 있는 금액, 이번 달 한눈에(분석 문구), 요약 통계, 카테고리 도넛, 일별 지출, 월간 회고, 최근 내역. 보일 카드와 순서는 설정에서 정함 |
| 🧾 **내역** | 목록·달력 보기, 가맹점·메모·#태그 검색, 카테고리·태그 필터, 정렬, 여러 건 선택 후 카테고리·구분 변경·삭제, 저장된 검색, 정리(미분류·중복 의심·평소보다 큰 지출) |
| 📊 **통계** | 월간(지난달 비교, 최근 6개월 평균, 결제수단별·요일별·시간대별 지출, 리포트 이미지), 연간(월별 비교, 작년 대비), 분석, 결산 |
| 📅 **계획** | 예산, 연간 예산, 예정표, 저축 목표, 챌린지, 반복 지출, 구독 관리, 할부·대출, 카드 청구, 정산, 연말정산, 시뮬레이터 |
| 🏦 **자산** | 계좌·현금·카드값·대출 계정, 자산·부채·순자산, 순자산 추이, 자산 구성, 잔액 한번에 갱신 |
| ⚙️ **설정** | 화면과 보안, 분류·결제수단·멤버, 캘린더 연동, 계정 보안, 알림, 데이터 관리 |

### 기간 선택

홈·내역·통계는 월 / 주 / 분기 / 올해 / 작년 / 최근 7·30·90일 / 직접 지정 기간으로 볼 수 있습니다. 월 시작일을 1일이 아닌 날(예: 월급날)로 바꿀 수 있습니다.

### 자동 분류

- 내역에 카테고리를 지정하면 가맹점 이름이 규칙으로 저장되고, 같은 가맹점의 미분류 내역도 함께 채워집니다.
- 편의점·교통·구독 등 자주 쓰는 가맹점을 묶은 기본 분류 규칙 팩을 한 번에 추가할 수 있습니다.
- 규칙을 기존 내역에 다시 적용할 수 있습니다.
- 가맹점 별칭(키워드 → 보여줄 이름)과 태그 이름 바꾸기·합치기·삭제를 지원합니다.

### 분석

| 항목 | 내용 |
| --- | --- |
| 가계 건강 점수 | 저축률, 예산 준수, 고정비 비율, 비상금으로 매긴 점수 |
| 월말 지출 예측 | 진행 중인 기간의 예상 지출과 예상 범위 |
| 비상금 지표 | 은행 계좌·현금으로 수입 없이 버틸 수 있는 기간 |
| 돈의 흐름 | 수입이 어떤 지출로 흘러갔는지 보여주는 생키 차트 |
| 카테고리 트리맵 / 카테고리 × 월 표 | 최근 12개 기간 표, CSV 저장 |
| 소비 패턴 | 시간대, 평일·주말, 기간 초반·중반·후반, 소액·심야 결제 |
| 멤버별 지출 | 나·배우자 등 멤버별 합계 |
| 연간 지출 히트맵 / 결산 | 무지출 일수, 최장 무지출 연속, 단골 가게, 가장 큰 지출 |
| 가맹점·카테고리 상세 | 월별 추이, 건당 금액 추이, 가맹점 순위 |

### 계획 도구

| 항목 | 내용 |
| --- | --- |
| 예산 | 월 전체·카테고리별 기본 예산, 남은 예산 이월, 이번 달만 조정, 최근 3개 기간 기준 예산 추천 |
| 연간 예산 | 여행·경조사처럼 1년 단위 예산을 카테고리나 태그에 연결 |
| 예정표 | 반복·할부·대출을 합친 이번 기간 예정 수입·지출 |
| 저축 목표 | 목표 금액·기한, 자산 계정과 연결해 잔액 자동 반영, 달성 시뮬레이터 |
| 챌린지 | 무지출 데이, 카테고리 금액 한도 (매주·매월) |
| 반복 지출 / 구독 관리 | 월세·구독 등 반복 내역, 일시 중지, 구독 자동 감지와 1년 환산 |
| 할부·대출 | 월 납부액·총 개월 수, 납부 현황 |
| 카드 청구 | 결제수단의 결제일·이용 기간으로 30일 안에 결제될 카드값 계산 |
| 정산 | 내역을 더치페이로 나누고 받을 돈·받음 표시 관리 |
| 연말정산 | 신용·체크카드, 전통시장, 대중교통, 도서·공연 공제 계산 |
| 시뮬레이터 | 대출 상환(원리금균등·원금균등·만기일시, 거치 기간), 자산 성장(수익률·물가상승률) |

### 그 밖의 특징

- 이메일·비밀번호 로그인과 2단계 인증(TOTP, 인증 앱 QR코드 등록)
- 비밀번호 변경, 로그인된 기기 목록과 다른 기기 모두 로그아웃, 자동 로그아웃(15분 / 30분 / 1시간)
- 이메일 월간 리포트, 웹 푸시 알림(새 결제·입금, 예산 80%·100% 도달), 테스트 발송
- 캘린더(ICS) 구독 주소로 반복·할부·카드 결제일을 구글 캘린더 등에 표시, 금액 표시 선택
- 기간 마감: 마감한 기간의 내역을 바꾸려 하면 확인 창 표시
- 활동 기록(90일 보관), 오류 기록(웹 오류·앱 강제 종료, 30일 보관), 휴지통 복구·완전 삭제
- JSON 백업 복원(앱에서 만든 백업 포함), CSV 내보내기, 계정 영구 삭제
- 앱에서 들어온 내역을 실시간으로 반영 (Supabase Realtime)
- 라이트 / 다크 / 기기 설정 테마, 강조 색상, 금액 가리기
- PC 단축키(N 내역 추가, / 검색, ← → 기간 이동, 1~6 탭 이동, ? 도움말)와 Ctrl+K 명령 팔레트
- 데스크톱 사이드바 + 모바일 하단 탭 반응형 레이아웃
- GitHub Actions로 매일 Supabase에 요청을 보내 무료 플랜 휴면 방지
- `http://192.168.x.x` 같은 비보안 로컬 환경에서도 동작하도록 UUID 직접 생성

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router, Cache Components), React 19 |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS 4 |
| 차트 | Recharts 3 |
| 아이콘 | lucide-react |
| 백엔드 / 인증 | Supabase (PostgreSQL, Auth, Realtime, Edge Functions) |
| 알림 | Web Push (서비스 워커 `public/sw.js`) |
| 자동화 | GitHub Actions (`keepalive.yml`) |

## 프로젝트 구조

```
chagok-web/
├── .github/workflows/
│   └── keepalive.yml       # Supabase 휴면 방지 (매일 ping RPC 호출)
├── api/ics/[token]/
│   └── route.ts            # 캘린더(ICS) 구독 피드
├── app/
│   ├── page.tsx            # 메인 화면: 로그인, 2단계 인증, 탭 전환, 데이터 로딩, 단축키
│   ├── layout.tsx / manifest.ts / globals.css
│   ├── lib.ts              # Supabase 클라이언트, 타입, 통계 계산, 유틸
│   ├── ui.tsx / Toast.tsx / ChartTip.tsx / ColorPicker.tsx
│   ├── *.ts                # 기간(period, range), 예산, 자산, 건강 점수, 챌린지, 푸시, 캐시 등 로직
│   ├── HomeView.tsx        # 홈 탭 (InsightCard, NoteCard)
│   ├── TxView.tsx          # 내역 탭 (TxRow, TxSheet, CalendarView, CleanupView, SavedSearches, SplitPanel)
│   ├── StatsView.tsx       # 통계 탭 (MoreStats, AnnualView, AnalysisView, WrappedView, RangeStats)
│   ├── PlanView.tsx        # 계획 탭 (BudgetView, GoalsView, ChallengeView, TaxView, SimView 등)
│   ├── AssetsView.tsx      # 자산 탭 (AccountSheets, EmergencyCard)
│   ├── SettingsView.tsx    # 설정 탭: 카테고리, 자동 분류 규칙, CSV
│   ├── *Section.tsx        # 설정 항목 (보안, 알림, 백업, 오류·활동 기록, 휴지통, 계정 등)
│   └── CommandPalette.tsx / ShortcutsSheet.tsx / RegisterSW.tsx
└── public/
    ├── sw.js               # 서비스 워커 (웹 푸시 수신)
    └── icon-*.png          # 아이콘 (192 / 512 / maskable)
```

## 시작하기

### 1. 설치

```bash
git clone https://github.com/MyLittleRengar/chagok-web.git
cd chagok-web
npm install
```

### 2. 환경 변수

프로젝트 루트에 `.env.local` 파일을 만들고 다음 값을 입력합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your-vapid-public-key   # 웹 푸시를 쓸 때만
```

휴면 방지 워크플로를 쓰려면 GitHub 저장소 Secrets에 `SUPABASE_URL`, `SUPABASE_ANON_KEY`를 등록합니다.

### 3. 실행

```bash
npm run dev     # 개발 서버 (http://localhost:3000)
npm run build   # 프로덕션 빌드
npm run start   # 프로덕션 서버
npm run lint    # ESLint
```

### 4. 첫 실행 후 설정

1. 회원가입 후 로그인합니다.
2. 설정에서 월 시작일, 결제수단(카드 결제일·이용 시작일), 멤버를 등록합니다.
3. 필요하면 기본 분류 규칙 팩을 추가합니다.
4. 자산 탭에서 통장·현금 계정을 추가하면 순자산과 비상금 지표가 계산됩니다.
5. 2단계 인증, 알림, 캘린더 연동은 설정에서 켭니다.

## 데이터베이스

앱이 사용하는 Supabase 테이블은 다음과 같습니다.

| 테이블 | 용도 |
| --- | --- |
| `transactions` | 거래 내역 (`type`: expense / income / transfer, `tags`, `payment_method_id`, `member_id`, `deleted_at` 등) |
| `categories` | 카테고리 (`kind`, `emoji`, `color`, `sort_order`) |
| `category_rules` | 자동 분류 규칙 |
| `merchant_aliases` | 가맹점 별칭 |
| `budgets` / `budget_overrides` | 기본 예산 / 기간별 조정 |
| `annual_budgets` | 연간 예산 |
| `goals` | 저축 목표 |
| `challenges` | 지출 챌린지 |
| `recurring` | 반복 지출·수입 |
| `installments` | 할부·대출 |
| `accounts` / `account_snapshots` | 자산 계정 / 잔액 기록 |
| `payment_methods` | 결제수단 (결제일, 이용 기간) |
| `members` | 멤버 |
| `splits` | 더치페이 정산 |
| `tax_settings` | 연말정산 설정 |
| `saved_searches` | 저장된 검색 |
| `closed_periods` | 마감한 기간 |
| `period_notes` | 월간 회고 |
| `favorites` | 즐겨찾기 |
| `user_settings` | 사용자 설정 |
| `notify_settings` / `push_subscriptions` | 메일·푸시 알림 설정 / 브라우저 푸시 구독 |
| `ics_tokens` | 캘린더 구독 주소 토큰 |
| `activity_log` | 활동 기록 |
| `error_log` | 오류 기록 |

| RPC / 함수 | 용도 |
| --- | --- |
| `run_recurring` | 반복 내역 생성 |
| `set_balance` | 계정 잔액 갱신 |
| `reapply_rules` | 규칙을 기존 내역에 적용 |
| `apply_payment_methods` | 결제수단이 없는 기존 내역에 적용 |
| `merge_categories` | 카테고리 합치기 |
| `rename_tag` / `delete_tag` | 태그 이름 바꾸기 / 삭제 |
| `apply_split` / `cancel_split` | 정산 만들기 / 취소 |
| `my_sessions` | 로그인된 기기 목록 |
| `ics_events` | 캘린더 피드 일정 |
| `delete_my_account` | 계정 삭제 |
| `ping` | 휴면 방지 |
| Edge Function `monthly-report` / `send-push` | 월간 리포트 메일 / 웹 푸시 발송 |

> 스키마 SQL과 Edge Function 코드는 저장소에 포함되어 있지 않습니다. 위 표는 코드에서 호출하는 이름 기준입니다.

## 기본 카테고리

🍚 식비 · ☕ 카페 · 🏪 편의점 · 🚇 교통 · 🛍️ 쇼핑 · 🏠 생활 · 💊 의료 · 🎬 문화/여가 · 📺 구독 · ✨ 기타
