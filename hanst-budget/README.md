# 2027 HanST 예결산 웹 서비스

2027 한동대학교 한스트(HanST)의 6개 팀(본부·기획운영·데코·새섬·미디어·지원) 예산 편성, 지출 집행, 영수증 증빙, 결산 공개를 하나로 처리하는 Next.js 앱입니다.
구현 명세는 [`PROMPT.md`](./PROMPT.md), 레퍼런스(2026 창문축제 예결산 사이트) 분석은 [`reference-notes.md`](./reference-notes.md)에 있습니다.

| 경로 | 설명 |
|---|---|
| `/` | 공개 뷰 / 관리자 진입 선택 |
| `/` | 한 페이지. 상단 **[작성 | 보기]** 로 전환 (비밀번호 없음) |
| `/?mode=view` | 공개용 대시보드 (차트·예결산서·인쇄) |
| `/?s=hanst-2027#d=…` | 데이터가 담긴 공유 링크 — 읽기 전용 |
| `/admin`, `/s/{id}` | 예전 주소. `/` 로 자동 이동 |

## 로컬 실행

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Vercel 배포

1. Vercel에서 이 저장소를 Import
2. **Root Directory**를 `hanst-budget`로 지정 (Framework: Next.js 자동 인식)

## 작성 방법

예산안 한 장을 표 하나에 적는 방식입니다.

1. **단계** 고르기 — 예산안(편성 금액) · 추가경정안(바뀐 금액만) · 결산안(실제 쓴 금액 + 증빙)
2. **팀 탭** 고르기 — 본부팀 … 지원팀, 총계
3. **수입** / **지출** 표에 바로 적기
   - 장 고르기 → 관(사업명) 적기 → 항(비목) 고르기 → 학생회비 또는 비학생회비 칸에 금액
   - 산출근거에 `상품권 5,000 × 5 + 배달 100,000` 처럼 적으면 합계가 계산되어 금액이 채워집니다
   - 같은 사업에 비목을 더하려면 **+ 항 추가**, 새 사업은 **지출에 관 추가**
4. 오른쪽(좁은 화면은 아래) **검사**가 빈칸·예산초과·영수증 누락을 알려 주고, 누르면 그 줄로 이동합니다. **계정과목 찾기**에 "버스", "현수막"처럼 적으면 맞는 항을 알려 줍니다.
5. **공유 링크 → 복사**로 다른 사람에게 보냅니다.

칸을 벗어나면 자동 저장 · Enter 아래 칸 · Esc 입력 취소.

## 데이터 저장과 공유 링크 (프로토타입 한계)

- 데이터는 브라우저 `localStorage`(`hanst-budget:v1:doc`)에 저장됩니다. **다른 기기·브라우저에서는 관리자 데이터가 보이지 않습니다.**
- 그래서 작성 화면의 공유 링크 바에서 **데이터 포함 링크**(기본 켜짐)를 복사하세요. `/?s={id}#d=…` 형태로 데이터를 압축해 주소에 담아, 어느 기기에서나 같은 내용이 보입니다. 이미지 영수증 원본은 용량 때문에 링크에서 빠지며, URL 영수증은 그대로 보입니다.
- 링크 종류: **실시간**(같은 브라우저에서 최신 데이터) / **스냅샷**(발급 시점 고정).
- 예시 데이터는 없습니다. 처음 열면 빈 표에서 시작합니다.
- 비밀번호가 없습니다. 작성 내용은 그 브라우저에만 저장되므로, 다른 사람은 공유 링크로 받은 내용을 읽기만 할 수 있습니다.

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
