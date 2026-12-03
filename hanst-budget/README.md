# 2027 HanST 예결산 웹 서비스

2027 한동대학교 한스트(HanST)의 6개 팀(본부·기획운영·데코·새섬·미디어·지원) 예산 편성, 지출 집행, 영수증 증빙, 결산 공개를 하나로 처리하는 Next.js 앱입니다.
구현 명세는 [`PROMPT.md`](./PROMPT.md), 레퍼런스(2026 창문축제 예결산 사이트) 분석은 [`reference-notes.md`](./reference-notes.md)에 있습니다.

| 경로 | 설명 |
|---|---|
| `/` | 공개 뷰 / 관리자 진입 선택 |
| `/admin` | 기획운영팀 전용 (PIN, 기본 `2027`) — 6단계 작성 화면: 기본 정보 → 수입 → 팀 배정 → 예산 편성 → 집행·정산 → 검토·공개 |
| `/s/[shareId]` | 로그인 없는 읽기 전용 공개 뷰 (기본 `hanst-2027`) |

## 로컬 실행

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Vercel 배포

1. Vercel에서 이 저장소를 Import
2. **Root Directory**를 `hanst-budget`로 지정 (Framework: Next.js 자동 인식)
3. (선택) 환경변수 `NEXT_PUBLIC_ADMIN_PIN`으로 관리자 PIN 변경

## 작성 방법 (관리자)

1. **기본 정보** — 문서 제목·기구 이름·회계연도
2. **수입** — 표에 바로 입력. 빠른 추가 버튼(이월금·지원금·참가비)
3. **팀 배정** — 팀별 한도. 편성을 먼저 했다면 '편성 합계로 채우기'
4. **예산 편성** — 팀 탭에서 스프레드시트처럼 입력. 자주 쓰는 항목 버튼, 줄 복제, **엑셀 붙여넣기**(열: 항목명 | 비목 | 단가 | 수량 | 단위 | 비고)
5. **집행·정산** — 결산액 입력(집행일자·상태 자동), '예산액과 같게' 버튼, 영수증·사유 등록
6. **검토·공개** — 체크리스트·검사 확인 후 공유 링크 발급

표 입력: 칸을 벗어나면 자동 저장 · Enter 아래 칸 · 마지막 줄에서 Enter 새 줄 · Esc 입력 취소.

## 데이터 저장과 공유 링크 (프로토타입 한계)

- 데이터는 브라우저 `localStorage`(`hanst-budget:v1:doc`)에 저장됩니다. **다른 기기·브라우저에서는 관리자 데이터가 보이지 않습니다.**
- 그래서 관리자 화면의 공유 링크 바에서 **데이터 포함 링크**(기본 켜짐)를 복사하세요. `/s/{id}#d=…` 형태로 데이터를 압축해 주소에 담아, 어느 기기에서나 같은 내용이 보입니다. 이미지 영수증 원본은 용량 때문에 링크에서 빠지며, URL 영수증은 그대로 보입니다.
- 링크 종류: **실시간**(같은 브라우저에서 최신 데이터) / **스냅샷**(발급 시점 고정).
- 예시 데이터는 없습니다. 작성된 내용이 없는 상태로 `/s/hanst-2027`을 열면 "아직 공개된 예결산안이 없습니다" 안내가 나옵니다.
- PIN은 간이 보호일 뿐 보안 인증이 아닙니다.

## Supabase로 전환

UI는 `lib/budgetStore.ts`의 `BudgetStore` 인터페이스만 사용합니다. 같은 인터페이스로 `SupabaseBudgetStore`를 만들고 파일 맨 아래 교체 지점 한 줄만 바꾸면 됩니다. 영수증 이미지는 Storage 버킷 `receipts`에 올리고 경로를 저장하세요. 전환하면 위의 기기 간 공유 한계가 사라집니다.

```sql
create table documents (
  id uuid primary key default gen_random_uuid(),
  title text not null, org_name text not null, fiscal_year int not null,
  version int not null default 1, updated_at timestamptz not null default now()
);
create table incomes (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  gwan text not null, name text not null, fund text not null check (fund in ('학생회비','비학생회비')),
  amount bigint not null default 0, actual_amount bigint, basis text default '', note text default ''
);
create table allocations (
  document_id uuid references documents(id) on delete cascade,
  team_id text not null, amount bigint not null default 0,
  primary key (document_id, team_id)
);
create table budget_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  team_id text not null, hang text not null, name text not null, vendor text default '',
  fund text not null, unit_price bigint not null, quantity int not null, unit_label text default '',
  budget_amount bigint generated always as (unit_price * quantity) stored,
  revised_amount bigint, actual_amount bigint, executed_at date,
  payment_method text check (payment_method in ('공용카드','계좌이체','개인선결제')),
  reason text default '', receipt_kind text, receipt_path text,
  status text not null default '예산편성', note text default '',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table share_links (
  share_id text primary key, document_id uuid references documents(id) on delete cascade,
  mode text not null check (mode in ('live','snapshot')), snapshot jsonb, created_at timestamptz default now()
);
-- RLS: anon은 share_links를 통한 select만 허용, 쓰기는 authenticated(관리자)만.
```

## 구조

```
app/            page.tsx · admin/page.tsx · s/[shareId]/page.tsx
components/     BudgetDashboard(공개 본문) · PublicView · admin/(Workspace·steps·cells) · dashboard/ · table/ · summary/ · modals/ · layout/ · ui/
lib/            types · teams · accounts(장·관·항) · calc(집계·상태·검사) · emptyDoc · templates · paste · items · budgetStore · csv · image · format · useBudget
```
