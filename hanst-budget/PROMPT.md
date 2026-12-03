# 2027 HanST 예결산 웹 서비스 — 구현 프롬프트 (v2, 레퍼런스 반영)

> 이 문서는 AI 코딩 도구(Claude Code, Cursor, v0 등)에 **그대로 붙여 넣는** 구현 지시문입니다.
> 레퍼런스 분석 근거는 같은 폴더의 `reference-notes.md`를 참고하세요.
> v1(초안) 대비 변경점: 레퍼런스 placeholder 확정, 데이터 모델·저장 계층 계약 명시, 모호한 계산·상태 규칙 확정, 더미 데이터 수치 고정, 완료 기준 체크리스트 추가.

---

## 0. 역할과 출력 규칙

당신은 회계·예결산 대시보드 설계 경험이 풍부한 시니어 풀스택 프론트엔드 개발자입니다.
아래 명세대로 **'2027 한동대학교 한스트(HanST) 예결산안 관리 및 공개 웹 서비스'**를 구현하세요.

**출력 규칙 (반드시 지킬 것)**
1. `// TODO`, `...`, "이하 생략", "기존과 동일" 금지. 모든 파일을 **전체 코드**로 출력합니다.
2. 출력 순서: ① 파일 트리 → ② 설정 파일(`package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `next.config.mjs`) → ③ `lib/` → ④ `components/` → ⑤ `app/` → ⑥ `README.md`(로컬 실행·Vercel 배포·Supabase 전환 방법).
3. 각 파일 앞에 경로를 코드펜스 제목으로 적습니다. 예: ```` ```ts title="lib/budgetStore.ts" ````
4. 모든 금액은 **정수(원)** 로만 다룹니다. 부동소수점 금지.
5. 마지막에 §11 완료 기준 체크리스트를 스스로 점검한 결과를 표로 보고합니다.

---

## 1. 프로젝트 개요

- **목표:** 2027 한스트 6개 팀의 ① 예산 편성 → ② 지출 집행·영수증 증빙 → ③ 실시간 집계 → ④ 교내 감사·학우 대상 읽기 전용 공개(`/s/[shareId]`)를 하나의 흐름으로 처리
- **배포:** Vercel, 반응형(데스크톱 1280px / 모바일 375px)
- **문서 메타:** 서비스명 `2027 한동대학교 한스트(HanST) 예결산안`, 서류에 찍히는 기구 이름 `2027 한스트 기획운영팀`, 회계연도 `2027`

---

## 2. 레퍼런스(2026 창문축제 예결산 사이트)에서 가져올 것

레퍼런스: `https://hgu-budget.vercel.app/s/wfejdvgrc7` (총학생회 예·결산 도구)

### 2-1. 반드시 따를 화면 흐름
`문서 헤더(제목·버전·저장됨·내려받기·인쇄)` → `공유 링크 바` → `단계 탭(예산안 / 결산안)` → `총괄 요약 KPI` → `팀별 비교(차트 + 카드)` → `팀 탭(팀명 + 항목 수 배지, 마지막 '총계')` → `세부 내역 테이블(필터·검색·소계)` → `영수증·지출 상세 모달` → `수입·지출 총괄표` → `검사(자동 점검) 패널`

### 2-2. 반드시 유지할 항목·컬럼·표기
| 요소 | 규칙 |
|---|---|
| **장·관·항 계정 체계** | 모든 지출 항목은 `장 > 관 > 항`에 속한다. UI의 "비목" = **항**(계정과목). 비목 셀 아래에 `장 › 관`을 회색 작은 글씨로 표시. 항 선택 시 정의 문구(§6-3)를 툴팁/보조 문구로 표시. |
| **수입·지출 분리** | 수입(재원)과 지출(팀별 항목)을 별도 섹션·별도 합계로 관리. 섹션 제목 우측에 섹션 합계 금액. |
| **이월금** | 수입의 한 관(`이월금`)으로 표시. 총괄표·KPI 툴팁에 "이월금 포함" 명시. |
| **재원 구분** | 모든 수입·지출 항목은 `학생회비` / `비학생회비` 중 하나의 재원을 가진다. 총괄표는 `학생회비 | 비학생회비 | 전체` 3열. |
| **산출근거** | `단가 × 수량` 자동 문자열 + 선택 입력 메모. 예: `9,000원 × 120명 = 1,080,000원` |
| **확정 예산 / 결산률** | 결산안 단계 표에 `확정 예산`(회색) 과 `결산률`(소수 1자리 %) 표시 |
| **부분계·총계** | 공개 뷰 "예결산서(장·관·항)" 보기에서 관마다 `부분계`, 섹션마다 `총계` 행 |
| **빈 값 표기** | 0원/미입력 금액 셀은 `—`(em dash, 회색) |
| **지출 상세 3분할 요약** | 모달 상단에 `예산 | 집행 | 남은 예산` |
| **버전·저장 상태** | 헤더에 `v{n} · 저장됨`(저장할 때마다 n+1), 공개 뷰는 `최종 업데이트 YYYY-MM-DD HH:mm` |

### 2-3. 레퍼런스보다 개선할 것
1. 레퍼런스는 **모바일에서 표가 잘림** → 모바일은 카드형 리스트로 전환(§8-3).
2. 레퍼런스의 공유 링크는 **편집 가능** → `/s/[shareId]`는 **완전 읽기 전용**. 편집 UI 컴포넌트 자체를 렌더링하지 않는다(CSS로 숨기기 금지).
3. 레퍼런스엔 시각화가 없음 → KPI 4카드 + 그룹 막대 차트 추가.
4. 레퍼런스의 "품의 1/2장" 배지 대신 명시적 **정산 상태 배지 5종**.

### 2-4. 이번 범위에서 제외
`회칙에 묻기`(AI), `결재함`·다단계 결재, `계정과목 찾기`, 다중 문서(예산안 목록), 품의서 다건 관리(항목당 영수증 1건으로 단순화).

---

## 3. 조직 — 6개 팀 (고정)

모든 필터·차트·카드·드롭다운은 이 순서와 색상을 사용합니다. `lib/teams.ts`에 상수로 정의.

| id | 팀명 | 배지 컬러 | 담당 |
|---|---|---|---|
| `hq` | 본부팀 | `#1E3A8A` | 전체 총괄, 보험, 외빈·강사 사례비, 예비비 |
| `plan` | 기획운영팀 | `#2563EB` | 프로그램 운영, 행사장·장비 대관, 인쇄물 |
| `deco` | 데코팀 | `#7C3AED` | 포토존·무대 제작, 현수막·배너, 공간 연출 소품 |
| `saesum` | 새섬팀 | `#059669` | 새섬 교육 자료, 팀별 모임 지원, 새섬 굿즈·식대 |
| `media` | 미디어팀 | `#D97706` | 촬영·음향 장비 임차, 라이선스, 홍보 콘텐츠 |
| `support` | 지원팀 | `#DC2626` | 식음료·간식 보급, 운반·차량, 안전·구급 물품 |

배지 텍스트는 흰색, 배경은 팀 컬러. 차트 막대도 팀 컬러(예산=팀 컬러 35% 투명도, 결산=팀 컬러 100%).

---

## 4. 기술 스택 · 라우팅 · 파일 구조

- **Next.js 14 App Router + TypeScript(strict)**, **Tailwind CSS 3**, **Recharts**, **lucide-react**, `lz-string`(공유 스냅샷 압축), `nanoid`(ID)
- 외부 UI 라이브러리(shadcn 등) 없이 직접 작성. 폰트: Pretendard(CDN `@import`), 대체 `system-ui`.
- 모든 데이터 사용 컴포넌트는 `'use client'`. localStorage 접근은 `useEffect` 이후에만(하이드레이션 오류 방지).

### 라우팅
| 경로 | 설명 |
|---|---|
| `/` | 진입 선택 화면: `공개 예결산안 보기`(→ `/s/hanst-2027`) / `관리자 진입`(→ `/admin`) 두 개의 큰 카드 |
| `/admin` | PIN 보호. 예산 편성·지출 입력·영수증·검사·공유 링크 발급 |
| `/s/[shareId]` | 로그인 없는 읽기 전용 공개 뷰. 편집 컴포넌트 미포함 |

### 파일 트리
```
app/
  layout.tsx, globals.css, page.tsx
  admin/page.tsx
  s/[shareId]/page.tsx
  not-found.tsx
components/
  layout/DocHeader.tsx         # 제목·버전·저장됨·CSV·인쇄·(admin) 공유링크 바
  layout/ShareLinkBar.tsx      # URL input + 복사 (admin 전용)
  layout/StageTabs.tsx         # 예산안 / 결산안
  dashboard/KpiCards.tsx
  dashboard/TeamBarChart.tsx
  dashboard/TeamCardGrid.tsx
  table/FilterBar.tsx          # 전체+6팀 탭(항목 수 배지)+총계, 상태 필터, 검색
  table/BudgetTable.tsx        # 데스크톱 표 + 고정 소계 행
  table/MobileItemList.tsx     # 모바일 카드 리스트 + 하단 고정 소계 바
  table/LedgerView.tsx         # 장·관·항 계층표(부분계·총계) — 레퍼런스 스타일
  table/TeamTotalTable.tsx     # '총계' 탭: 팀별 비교표
  summary/FundSummaryTable.tsx # 수입/지출/잔액 × 학생회비/비학생회비/전체
  summary/AuditPanel.tsx       # 검사(자동 점검)
  modals/ReceiptModal.tsx
  modals/PinModal.tsx
  modals/ItemFormDialog.tsx    # 항목 추가·수정
  modals/IncomeFormDialog.tsx
  modals/AllocationDialog.tsx  # 팀별 배정 예산
  ui/StatusBadge.tsx, ui/TeamBadge.tsx, ui/Money.tsx, ui/ProgressBar.tsx, ui/Toast.tsx
lib/
  types.ts, teams.ts, accounts.ts (장·관·항 카탈로그)
  budgetStore.ts               # 데이터 접근 계층 (인터페이스 + LocalStorage 구현)
  seed.ts                      # 초기 더미 데이터
  calc.ts                      # 집계·상태·차액 계산 (순수 함수)
  format.ts                    # 원화·날짜·퍼센트 포맷
  csv.ts                       # CSV 생성·다운로드
  image.ts                     # 영수증 이미지 리사이즈
  useBudget.ts                 # React 훅 (store 구독)
```

---

## 5. 데이터 모델 (`lib/types.ts`)

```ts
export type TeamId = 'hq' | 'plan' | 'deco' | 'saesum' | 'media' | 'support';
export type Fund = '학생회비' | '비학생회비';
export type PaymentMethod = '공용카드' | '계좌이체' | '개인선결제';
export type StoredStatus = '예산편성' | '지출대기' | '영수증검토' | '정산완료';
export type ItemStatus = StoredStatus | '예산초과';           // 예산초과는 계산으로만 생성
export type Stage = '예산안' | '결산안';

export interface Receipt {
  kind: 'image' | 'url';
  dataUrl?: string;        // kind==='image' : 리사이즈된 JPEG base64
  url?: string;            // kind==='url'
  fileName?: string;
  uploadedAt: string;      // ISO
}

export interface IncomeItem {
  id: string;
  gwan: '이월금' | '학생경비' | '사업 수익금' | '교비 지원금';   // 관
  name: string;            // 예: '2026 한스트 이월금'
  fund: Fund;
  amount: number;          // 예산(편성) 수입
  actualAmount: number | null;  // 결산(실제 입금) — 미확정이면 null
  basis: string;           // 산출근거
  note: string;
}

export interface BudgetItem {
  id: string;
  teamId: TeamId;
  hang: string;            // 항(=비목). accounts.ts 카탈로그의 키
  name: string;            // 세부 항목명
  vendor: string;          // 거래처
  fund: Fund;
  unitPrice: number;
  quantity: number;
  unitLabel: string;       // '명', '개', '일' 등 — 산출근거 문자열용
  budgetAmount: number;    // = unitPrice * quantity (저장 시 항상 재계산)
  revisedAmount: number | null; // 추가경정 예산(없으면 null) → 확정 예산 = revised ?? budget
  actualAmount: number | null;  // 결산액. 미집행 null
  executedAt: string | null;    // 'YYYY-MM-DD'
  paymentMethod: PaymentMethod | null;
  reason: string;          // 지출 사유
  receipt: Receipt | null;
  status: StoredStatus;
  note: string;            // 비고
  createdAt: string;
  updatedAt: string;
}

export interface TeamAllocation { teamId: TeamId; amount: number; }

export interface ShareLink {
  shareId: string;         // 'hanst-2027' 또는 10자 소문자+숫자
  createdAt: string;
  mode: 'live' | 'snapshot';
  snapshot?: BudgetDocument;   // mode==='snapshot'일 때 발급 시점 데이터
}

export interface BudgetDocument {
  meta: { title: string; orgName: string; fiscalYear: number; version: number; updatedAt: string };
  incomes: IncomeItem[];
  allocations: TeamAllocation[];
  items: BudgetItem[];
  shareLinks: ShareLink[];
}
```

---

## 6. 계산 규칙 (`lib/calc.ts` — 순수 함수, 단위 테스트 가능하게)

### 6-1. 금액 정의
| 용어 | 정의 |
|---|---|
| 항목 예산액 | `budgetAmount = unitPrice × quantity` |
| 확정 예산 | `revisedAmount ?? budgetAmount` (표·차액·집행률은 **확정 예산** 기준) |
| 결산액 | `actualAmount ?? 0` |
| **차액** | `확정 예산 − 결산액` → 양수 = 절감(파랑 `#2563EB`, `+` 부호), 음수 = 초과(빨강 `#DC2626`, `−` 부호), 0 = 회색 `#94A3B8` |
| 팀 배정 예산 | `allocations[teamId].amount` |
| 팀 편성 합계 | 해당 팀 항목 확정 예산 합 |
| 팀 집행액 | 해당 팀 결산액 합 |
| 팀 잔액 | `팀 배정 예산 − 팀 집행액` |
| 팀 집행률 | `팀 집행액 / 팀 배정 예산 × 100` (소수 1자리, 배정 0이면 0) |
| **KPI 총 편성 예산** | `Σ 팀 배정 예산` |
| KPI 총 집행액 | `Σ 결산액` |
| KPI 잔여 예산 | `총 편성 예산 − 총 집행액` |
| KPI 전체 집행률 | `총 집행액 / 총 편성 예산 × 100` |
| 수입 총계 | `Σ incomes.amount` (이월금 포함) |
| 총괄 잔액 | `수입 − 지출` 을 학생회비·비학생회비·전체 각각 계산 |

### 6-2. 정산 상태
- 저장되는 상태: `예산편성 → 지출대기 → 영수증검토 → 정산완료`
- `resolveStatus(item)`: **결산액 > 확정 예산이면 저장 상태와 무관하게 `예산초과`** 반환. 그 외에는 저장 상태 반환.
- 입력 시 자동 제안(관리자가 바꿀 수 있음):
  - 결산액 입력 + 영수증 없음 → `지출대기`
  - 결산액 입력 + 영수증 있음 → `영수증검토`
  - `정산완료`는 관리자가 직접 선택해야 함. 영수증 없는 항목을 `정산완료`로 바꾸면 확인 모달("영수증 없이 정산완료 처리할까요?")
- 배지 색: 예산편성 slate / 지출대기 amber / 영수증검토 sky / 정산완료 emerald / 예산초과 red. 모두 아이콘 + 텍스트(색만으로 구분 금지).

### 6-3. 장·관·항 카탈로그 (`lib/accounts.ts`)
레퍼런스의 계정 체계를 HanST용으로 축약해 상수로 정의. 항 선택 드롭다운은 `장 > 관` 그룹(optgroup)으로 표시.

| 장 | 관 | 항 (정의 문구) |
|---|---|---|
| 운영비 | 사무환경 | 사무용품비(소모품 중 사무 목적 구입), 소모품비(사무용품 외 소모품), 비품비 |
| 운영비 | 사업보조 | 대여비(장비·장소·차량 대여료), 수수료비용, 여비교통비, 운반비 |
| 운영비 | 조직관리 | 회의비, 복리후생비(다과비·내부행사비), 교육 훈련비 |
| 정기 사업비 | 한스트 | 운영비(행사 진행 물품), 인쇄비, 광고 선전비(현수막·배너·홍보물), 상품비(굿즈), 식비(행사 참여자 식비), 보험료, 인건비(사례비·섭외비), 숙박비, 구독비(라이선스) |
| 기타 사업비 | 기타 사업비 | 예비비(변동 대비 예비 지출) |

### 6-4. 검사(자동 점검) 규칙 — `AuditPanel`
결과가 없으면 "걸리는 것이 없습니다." 표시. 각 경고는 클릭 시 해당 행으로 스크롤·하이라이트.
1. **예산초과**: 결산액 > 확정 예산인 항목
2. **영수증 누락**: 결산액이 있는데 영수증 없음
3. **팀 편성 초과**: 팀 편성 합계 > 팀 배정 예산
4. **배정 초과**: Σ 팀 배정 예산 > 수입 총계
5. **거래처 표기 불일치**: 공백·대소문자 제거 후 같은 거래처가 다른 표기로 존재(예: `마스킹 테이프` / `마스킹테이프`)
6. **개인선결제 미정산**: 결제수단 개인선결제 & 상태가 정산완료 아님

---

## 7. 데이터 접근 계층 (`lib/budgetStore.ts`)

UI는 **이 인터페이스만** 사용합니다. 추후 `SupabaseBudgetStore`로 교체할 때 UI 수정이 없어야 합니다.

```ts
export interface BudgetStore {
  load(): Promise<BudgetDocument>;
  saveItem(item: BudgetItem): Promise<BudgetDocument>;        // upsert, version+1
  deleteItem(id: string): Promise<BudgetDocument>;
  saveIncome(income: IncomeItem): Promise<BudgetDocument>;
  deleteIncome(id: string): Promise<BudgetDocument>;
  setAllocations(a: TeamAllocation[]): Promise<BudgetDocument>;
  createShareLink(mode: 'live' | 'snapshot'): Promise<ShareLink>;
  getByShareId(shareId: string): Promise<BudgetDocument | null>;
  resetToSeed(): Promise<BudgetDocument>;
  exportJson(): Promise<string>;
  importJson(json: string): Promise<BudgetDocument>;
  subscribe(cb: (doc: BudgetDocument) => void): () => void;   // 다른 탭 변경도 반영(storage 이벤트)
}
export const budgetStore: BudgetStore = new LocalStorageBudgetStore();  // 교체 지점 1곳
```

**LocalStorage 구현 규칙**
- 키: `hanst-budget:v1:doc`, PIN 세션: `sessionStorage['hanst-budget:admin']`
- 최초 로드 시 데이터 없으면 `seed.ts`로 초기화. JSON 파싱 실패 시 seed로 복구 + 토스트.
- 저장 시 `meta.version += 1`, `meta.updatedAt = now`.
- `QuotaExceededError` 처리: 저장 실패 토스트 "저장 공간이 부족합니다. 영수증 이미지를 URL로 바꾸거나 일부를 삭제하세요." 후 이전 상태 유지.
- `getByShareId`:
  - `hanst-2027`은 항상 유효한 기본 공개 ID(live).
  - live 링크 → 현재 문서, snapshot 링크 → 저장된 스냅샷.
  - 등록되지 않은 ID → `null` → 공개 페이지에서 "존재하지 않는 공유 링크입니다" 안내.
- **프로토타입 한계와 대응 (중요):** localStorage는 브라우저별 저장이라, 다른 기기에서 `/s/[shareId]`를 열면 관리자 데이터가 보이지 않는다. 그래서:
  1. 공유 링크 복사 시 **"데이터 포함 링크"** 옵션 제공: 문서에서 영수증 이미지(dataUrl)를 제외하고 `lz-string.compressToEncodedURIComponent`로 압축해 `/s/{shareId}#d={압축문자열}` 형태로 복사. 공개 페이지는 해시가 있으면 이를 최우선으로 렌더링(이미지 영수증은 "원본 이미지는 관리자 기기에만 저장됨" 표시, URL 영수증은 정상 표시).
  2. 해시도 로컬 데이터도 없고 ID가 `hanst-2027`이면 seed 데이터를 렌더링하고 상단에 "예시 데이터" 배너 표시.
  3. README에 Supabase 전환 시 이 제약이 사라짐을 명시.
- 하단 부록 A의 Supabase 스키마로 `SupabaseBudgetStore`를 같은 인터페이스로 작성할 수 있도록 주석으로 매핑 표기(구현은 하지 않아도 되며, 파일은 만들지 말 것 — 단, 인터페이스는 비동기로 유지).

---

## 8. 화면 명세

### 8-1. `/admin` (PIN 보호)
- 진입 시 `PinModal`: 4자리 숫자 입력(자동 포커스, 숫자 키패드 `inputMode="numeric"`), 초기 PIN `2027`(`NEXT_PUBLIC_ADMIN_PIN` 환경변수로 덮어쓰기 가능), 틀리면 흔들림 애니메이션 + "PIN이 올바르지 않습니다", 성공 시 sessionStorage에 기록. 상단에 "간이 보호이며 보안 인증이 아닙니다" 안내. `잠금` 버튼으로 세션 해제.
- **상단 툴바 (DocHeader + ShareLinkBar)**: 제목, `v{n} · 저장됨`, `공개 뷰 미리보기`(새 탭), `CSV`, `인쇄`, `JSON 백업/복원`, `초기 데이터로 리셋`(확인 모달), **공유 링크 바**(URL input + `복사` + 모드 선택: `실시간` / `스냅샷` + `데이터 포함` 체크박스). 복사 성공 시 토스트 "공유 링크를 복사했습니다".
- **① 수입·배정 패널**
  - 수입 표: `관 | 항목명 | 재원 | 예산 | 결산 | 산출근거 | 비고 | 편집·삭제`, `+ 수입 추가`
  - 팀별 배정 예산 표: 6팀 × `배정 예산(입력) | 편성 합계 | 차이`. 하단에 `배정 합계 / 수입 총계 / 미배정 잔액`. 배정 합계가 수입 총계를 넘으면 빨간 경고.
- **② 지출 항목 관리**: 공개 뷰와 동일한 FilterBar + BudgetTable에 `편집`·`삭제` 열과 `+ 항목 추가` 버튼. 행 클릭 = 편집.
- **ItemFormDialog** 필드(검증 포함):
  - 편성: 팀(필수), 비목=항(필수, 장›관 그룹 드롭다운, 정의 문구 표시), 세부 항목명(필수, 40자), 거래처, 재원, 단가(필수, ≥0 정수, 입력 중 콤마 표시), 수량(필수, ≥1), 단위, **예산액(읽기 전용 자동 계산)**, 추경 예산(선택), 비고
  - 집행: 결산액, 집행일자(date), 결제수단(라디오 3종), 지출 사유(textarea)
  - 영수증: 탭 `이미지 업로드` / `URL 등록`. 이미지: `accept="image/*"`, 드래그&드롭, 미리보기, 업로드 시 **긴 변 1280px·JPEG 품질 0.8로 리사이즈**(canvas), 결과 1.5MB 초과 시 거부. URL: `https?://` 검증, 이미지 확장자면 미리보기.
  - 상태: 셀렉트(§6-2 자동 제안 반영). 결산액 > 예산이면 경고 문구 "예산을 N원 초과합니다 — 공개 뷰에 '예산초과'로 표시됩니다".
  - 저장 = upsert + 토스트, `Esc`/바깥 클릭 닫기(입력 변경 있으면 확인).
- 삭제: 확인 모달 "‘{항목명}’을(를) 삭제할까요? 되돌릴 수 없습니다."
- **③ 검사 패널**(§6-4), **④ 수입·지출 총괄표**(FundSummaryTable)

### 8-2. `/s/[shareId]` (읽기 전용 공개)
1. **헤더**: `2027 한동대학교 한스트(HanST) 예결산안`, 보조 `서류에 찍히는 기구 이름 · 2027 한스트 기획운영팀`, `최종 업데이트 2027-02-21 14:30 · v{n}`, 버튼 `CSV 다운로드`, `인쇄용 리포트`. 편집·추가·삭제·공유 링크 발급 UI 없음.
2. **단계 탭**: `예산안` / `결산안`(기본 결산안) + 설명 문구(예산안: "편성된 예산입니다." / 결산안: "실제로 집행한 금액입니다."). 예산안 단계에서는 결산·차액·상태 관련 컬럼과 KPI 2~4를 숨기고 편성 정보만 표시.
3. **KPI 4열 카드**: 총 편성 예산 / 총 집행액(결산) / 잔여 예산 / 전체 집행률(%) + 프로그레스 바(100% 초과 시 빨강). 각 카드에 lucide 아이콘, 금액은 큰 숫자 + `원`.
4. **팀별 비교**
   - `TeamBarChart`: X축 6팀, 막대 `배정 예산` vs `결산액` 그룹, Y축 `만원` 단위 축약(예: `600만`), 툴팁은 원 단위 전체 금액 + 집행률. `ResponsiveContainer` 높이 320px.
   - `TeamCardGrid`(데스크톱 3×2, 태블릿 2열, 모바일 1열): 팀 배지, 배정 예산, 집행액, 잔액, 집행률 바, 항목 수. **카드 클릭 → 하단 테이블 팀 필터 적용 + 테이블로 부드럽게 스크롤**, 선택 카드는 팀 컬러 테두리.
5. **보기 전환**(세그먼트): `세부 내역`(기본) / `예결산서(장·관·항)` / `팀 총계`
   - **세부 내역**: FilterBar + BudgetTable(§8-4)
   - **예결산서(장·관·항)**: 레퍼런스 형식 LedgerView. 수입 섹션 → 지출 섹션. 컬럼(결산안): `장 | 관 | 항 | 확정 예산 | 학생회비 | 비학생회비 | 전체 | 결산률 | 산출근거`, 장·관 rowspan, 관별 `부분계`, 섹션 `총계`. 팀 필터 적용 가능.
   - **팀 총계**: TeamTotalTable — `팀 | 배정 예산 | 학생회비 | 비학생회비 | 결산 전체 | 결산률` + 총계 행
6. **수입·지출 총괄표**(FundSummaryTable): `구분 | 학생회비 | 비학생회비 | 전체` × `수입 / 지출 / 잔액(수입−지출)`, 이월금 포함 각주
7. **검사 패널**(읽기 전용, 감사 투명성 목적으로 공개)
8. 푸터: "본 자료는 2027 한스트 기획운영팀이 작성·공개합니다. 문의: 기획운영팀" + 공유 ID

### 8-3. 반응형
- **≥1024px**: 테이블 중심. 테이블 헤더 sticky.
- **<768px (375px 기준)**:
  - 팀 탭은 **가로 스크롤 칩**(`overflow-x-auto`, 스크롤바 숨김, 스냅), 선택 칩 자동 `scrollIntoView`
  - 세부 내역은 **카드 리스트**: 1행 `팀 배지 · 상태 배지`, 2행 세부 항목명(굵게) + `장›관›항`, 3행 `예산 / 결산 / 차액` 3열 숫자, 4행 집행일자·결제수단·영수증 버튼
  - 소계는 화면 하단 **sticky 소계 바**(예산 합계 / 결산 합계 / 차액 합계)
  - 예결산서 표는 가로 스크롤 컨테이너 + 첫 열 sticky
  - KPI 2×2, 헤더 버튼은 아이콘 + 짧은 라벨
- 모든 터치 타깃 최소 44px.

### 8-4. 세부 내역 테이블 (공개·관리자 공용)
- **FilterBar**: `전체 N` + 6팀 탭(팀명 + 항목 수 배지, 팀 컬러 점) + `총계`(→ 팀 총계 보기로 전환), 상태 필터(전체 + 5종, 다중 선택 칩), 항목명·거래처·사유 **실시간 검색**(debounce 150ms, 공백 무시, 대소문자 무시), `필터 초기화`. 필터 상태는 URL 쿼리(`?team=deco&status=정산완료&q=현수막`)와 동기화해 링크 공유 가능.
- **컬럼(고정 순서)**: `집행일자 | 팀명 | 비목 | 세부 항목명 | 예산액 | 결산액 | 차액 | 결제수단 | 영수증 | 상태`
  - 예산액 = 확정 예산(추경 있으면 우상단 `추경` 작은 표시)
  - 미집행: 집행일자·결제수단 `—`, 결산액 `—`, 차액은 예산 전액을 회색으로
  - 영수증: 있으면 `Receipt` 아이콘 버튼(이미지/URL), 없으면 회색 `없음`
  - 정렬: 헤더 클릭으로 집행일자·예산액·결산액·차액 오름/내림(기본: 팀 순서 → 집행일자)
- **소계 행**: `<tfoot>` sticky bottom, 현재 필터 결과 기준 `건수 | 예산 합계 | 결산 합계 | 차액 합계`(차액 색상 규칙 동일)
- 결과 0건: "조건에 맞는 항목이 없습니다" + 필터 초기화 버튼

### 8-5. ReceiptModal
- 헤더: 팀 배지 + `장 · 관 · 항` 경로 + 세부 항목명
- 3분할 요약: `예산 | 집행 | 남은 예산`(남은 예산 음수면 빨강 "초과")
- 영수증: 이미지면 확대 가능한 미리보기(클릭 시 원본 크기, 새 탭 열기), URL이면 링크 + 이미지 확장자면 미리보기, 없으면 "등록된 영수증이 없습니다"
- 상세: 집행일자, 결제수단, 거래처, 재원, 산출근거(`단가 × 수량 = 금액`), 지출 사유, 비고, 상태 배지
- 접근성: `role="dialog"`, `aria-modal`, 포커스 트랩, `Esc` 닫기, 닫힐 때 트리거 버튼으로 포커스 복귀

### 8-6. CSV 다운로드 (`lib/csv.ts`)
- **UTF-8 BOM(`﻿`)** + CRLF, 모든 필드 큰따옴표 이스케이프
- **현재 필터가 적용된 결과**를 내보냄. 파일명: `HanST_2027_예결산_{팀|전체}_{YYYYMMDD-HHmm}.csv`
- 컬럼: `집행일자, 팀명, 장, 관, 항(비목), 세부 항목명, 거래처, 재원, 단가, 수량, 예산액, 추경예산, 확정예산, 결산액, 차액, 결제수단, 영수증(있음/없음/URL), 상태, 지출 사유, 비고` + 마지막 `소계` 행
- 금액은 숫자 그대로(콤마 없이) — 엑셀에서 계산 가능하도록

### 8-7. 인쇄용 리포트 (`window.print()` + `@media print`)
- 숨김: 버튼, 필터바, 검색, 차트 툴팁, 모달, 공유 링크 바, 모바일 sticky 바
- 표시: 헤더(제목·기구명·최종 업데이트·인쇄 일시), KPI, 팀 카드(2열), **필터 무시하고 전체 항목 표**, 예결산서(장·관·항), 총괄표, 검사 결과
- A4 세로, 여백 12mm, 테이블 `page-break-inside: avoid`(행 단위), 각 섹션 제목 앞 `break-before: page`(첫 섹션 제외), 배경색 인쇄(`print-color-adjust: exact`)
- 레퍼런스의 바인더처럼, 마지막에 **"증빙 첨부" 섹션**: 영수증 이미지가 있는 항목을 팀별로 한 페이지에 2장씩(항목명·금액·집행일 캡션)

---

## 9. 디자인 가이드

| 토큰 | 값 |
|---|---|
| 배경 | `#F8FAFC` |
| 카드 | `#FFFFFF`, 테두리 `#E2E8F0`, radius 12px, 그림자 `0 1px 2px rgb(15 23 42 / .04)` |
| 포인트 | `#003876`(한동 딥 블루) — 주 버튼, 활성 탭, 링크, 프로그레스 바 |
| 텍스트 | 본문 `#0F172A`, 보조 `#64748B`, 비활성 `#94A3B8` |
| 테이블 헤더 | 배경 `#F1F5F9`, 12–13px, 굵게 |
| 절감/초과/일치 | `#2563EB` / `#DC2626` / `#94A3B8` |

- **숫자 규칙**: 모든 금액 셀 `font-variant-numeric: tabular-nums` + 우측 정렬. `Intl.NumberFormat('ko-KR')`로 천 단위 콤마. KPI·카드·모달은 `1,500,000원`, 표 셀은 숫자만(헤더에 `(원)`), 차액은 부호 포함(`+62,000`, `−72,000`).
- 퍼센트: 소수 1자리(`55.0%`). 날짜: `2027-02-14`, 업데이트 일시: `2027-02-21 14:30`.
- 라이트 모드 고정. 포커스 링 `#003876` 2px. 색 대비 WCAG AA.
- 톤: 대학 학생자치기구 결산 공개에 맞는 깔끔하고 투명한 모던 대시보드. 장식 그라데이션·이모지 금지.

---

## 10. 초기 더미 데이터 (`lib/seed.ts`) — 이 수치 그대로 사용

### 10-1. 수입 (합계 23,500,000원)
| 관 | 항목명 | 재원 | 예산 | 결산 | 산출근거 |
|---|---|---|---:|---:|---|
| 이월금 | 2026 한스트 이월금 | 학생회비 | 1,840,000 | 1,840,000 | 2026 결산 잔액 이월 |
| 학생경비 | 총학생회 한스트 지원금 | 학생회비 | 4,000,000 | 4,000,000 | 총학생회 정기 지원 |
| 교비 지원금 | 학생지원팀 행사 지원금 | 비학생회비 | 12,000,000 | 12,000,000 | 학생지원팀 지원 결정액 |
| 사업 수익금 | 새내기 참가비 | 비학생회비 | 5,660,000 | 5,420,000 | 20,000원 × 283명 (실납부 271명) |

### 10-2. 팀별 배정 예산 (합계 23,500,000원 = 수입 총계)
본부팀 6,000,000 · 기획운영팀 4,500,000 · 데코팀 3,500,000 · 새섬팀 3,000,000 · 미디어팀 2,500,000 · 지원팀 4,000,000

### 10-3. 지출 항목 18건 (모두 재원 `비학생회비`, 단 본부팀 OT 식비·새섬 다과비는 `학생회비`)
| # | 팀 | 항(비목) | 세부 항목명 | 거래처 | 단가 × 수량 | 예산액 | 결산액 | 집행일자 | 결제수단 | 영수증 | 상태 |
|---|---|---|---|---|---|---:|---:|---|---|---|---|
| 1 | 본부팀 | 보험료 | 전체 행사 상해보험 가입 | DB손해보험 | 4,500 × 520명 | 2,340,000 | 2,288,000 | 2027-02-10 | 계좌이체 | URL | 정산완료 |
| 2 | 본부팀 | 인건비 | 강사 사례비 및 숙박비 | 강사 3인 | 550,000 × 3명 | 1,650,000 | 1,650,000 | 2027-02-17 | 계좌이체 | URL | 정산완료 |
| 3 | 본부팀 | 식비 | 전체 스태프 OT 식비 | 한동 맘스터치 | 9,000 × 120명 | 1,080,000 | 1,152,000 | 2027-02-08 | 공용카드 | 이미지 | (영수증검토 → 계산상 **예산초과**) |
| 4 | 기획운영팀 | 운영비 | 프로그램 진행 소품 구입 | 다이소 포항양덕점 | 3,500 × 150개 | 525,000 | 498,700 | 2027-02-12 | 공용카드 | 이미지 | 영수증검토 |
| 5 | 기획운영팀 | 대여비 | 효암채플 음향·조명 추가 임차 | 사운드웍스 | 1,800,000 × 1식 | 1,800,000 | 1,800,000 | 2027-02-16 | 계좌이체 | URL | 정산완료 |
| 6 | 기획운영팀 | 인쇄비 | 행사 리플렛·명찰 인쇄 | 한동인쇄 | 1,900 × 600부 | 1,140,000 | — | — | — | 없음 | 지출대기 |
| 7 | 데코팀 | 운영비 | 캠퍼스 포토존 목재·시트지 제작 | 포항목재상사 | 425,000 × 2개 | 850,000 | 912,300 | 2027-02-11 | 개인선결제 | 없음 | (지출대기 → **예산초과**) |
| 8 | 데코팀 | 광고 선전비 | 대형 현수막 및 X배너 출력 | 애드프린트 | 68,000 × 10장 | 680,000 | 642,000 | 2027-02-09 | 공용카드 | URL | 정산완료 |
| 9 | 데코팀 | 운영비 | 무대 배경 데코 소품 | 미정 | 12,000 × 45개 | 540,000 | — | — | — | 없음 | 예산편성 |
| 10 | 새섬팀 | 인쇄비 | 새섬 사전 교육 자료집 제본 | 한동인쇄 | 4,200 × 130부 | 546,000 | 520,000 | 2027-02-05 | 계좌이체 | URL | 정산완료 |
| 11 | 새섬팀 | 복리후생비 | 새섬 팀별 조모임 다과비 | 쿠팡 | 30,000 × 26조 | 780,000 | 754,800 | 2027-02-13 | 개인선결제 | 이미지 | 영수증검토 |
| 12 | 새섬팀 | 상품비 | 새섬 단체 식별 굿즈 제작 | 마플샵 | 9,800 × 130개 | 1,274,000 | — | — | — | 없음 | 지출대기 |
| 13 | 미디어팀 | 대여비 | 행사 기록용 카메라·렌즈 대여 | 렌탈스튜디오 포항 | 180,000 × 4일 | 720,000 | 720,000 | 2027-02-14 | 계좌이체 | URL | 정산완료 |
| 14 | 미디어팀 | 구독비 | 홍보 영상용 음원·폰트 라이선스 | Artlist | 99,000 × 2건 | 198,000 | 214,500 | 2027-02-03 | 공용카드 | URL | (정산완료 → **예산초과**, 비고: 환율 변동) |
| 15 | 미디어팀 | 소모품비 | 무대 중계 케이블·배터리 | 쿠 팡 | 23,000 × 12개 | 276,000 | 251,600 | 2027-02-07 | 공용카드 | 이미지 | 영수증검토 |
| 16 | 지원팀 | 식비 | 생수 및 간식 대량 구매 | 이마트 포항점 | 2,100 × 600개 | 1,260,000 | 1,198,400 | 2027-02-15 | 공용카드 | URL | 정산완료 |
| 17 | 지원팀 | 대여비 | 물품 운반용 1톤 트럭 임차 | 포항렌트카 | 110,000 × 3일 | 330,000 | 330,000 | 2027-02-15 | 계좌이체 | URL | 정산완료 |
| 18 | 지원팀 | 대여비 | 구급약품·안전조끼·무전기 대여 | 세이프티렌탈 | 485,000 × 1식 | 485,000 | — | — | — | 없음 | 지출대기 |

- 영수증 "이미지" 항목은 seed에서 **인라인 SVG를 data URL로 생성**한 가짜 영수증(거래처·일자·금액·"SAMPLE" 워터마크)을 넣는다 — 외부 이미지 의존 금지.
- 영수증 "URL" 항목은 `https://example.com/receipts/hanst-2027-{번호}.pdf` 형식(미리보기 없이 링크만).
- 거래처 `쿠팡`(#11)을 #15에서는 일부러 `쿠 팡`으로 적어 **검사 패널의 거래처 표기 불일치** 데모가 보이게 한다.
- 각 항목에 현실적인 지출 사유 1~2문장을 작성(예: "OT 참석 인원이 108명→128명으로 늘어 식비가 초과됨").

### 10-4. 기대 집계값 (구현 검증용)
| 팀 | 배정 | 편성 합계 | 집행 | 잔액 | 집행률 |
|---|---:|---:|---:|---:|---:|
| 본부팀 | 6,000,000 | 5,070,000 | 5,090,000 | 910,000 | 84.8% |
| 기획운영팀 | 4,500,000 | 3,465,000 | 2,298,700 | 2,201,300 | 51.1% |
| 데코팀 | 3,500,000 | 2,070,000 | 1,554,300 | 1,945,700 | 44.4% |
| 새섬팀 | 3,000,000 | 2,600,000 | 1,274,800 | 1,725,200 | 42.5% |
| 미디어팀 | 2,500,000 | 1,194,000 | 1,186,100 | 1,313,900 | 47.4% |
| 지원팀 | 4,000,000 | 2,075,000 | 1,528,400 | 2,471,600 | 38.2% |
| **합계** | **23,500,000** | **16,474,000** | **12,932,300** | **10,567,700** | **55.0%** |

KPI: 총 편성 예산 23,500,000원 / 총 집행액 12,932,300원 / 잔여 예산 10,567,700원 / 집행률 55.0%. 예산초과 배지 3건(#3, #7, #14).

---

## 11. 완료 기준 (Acceptance Checklist)

**빌드·배포**
- [ ] `npm install && npm run build` 경고 없이 성공, `npm run lint` 통과
- [ ] Vercel에 별도 설정 없이 배포 가능(`/s/[shareId]`는 동적 라우트, 서버 데이터 의존 없음)
- [ ] 콘솔 하이드레이션 경고 0건

**관리자 `/admin`**
- [ ] PIN `2027` 외 입력 거부, 새로고침 후에도 세션 유지, `잠금`으로 해제
- [ ] 수입 추가·수정·삭제, 팀 배정 예산 수정 → KPI·차트·카드 즉시 반영
- [ ] 지출 항목 추가·수정·삭제, 예산액 자동 계산, 필수값 검증
- [ ] 이미지 영수증 업로드(리사이즈·미리보기)·URL 등록·교체·삭제
- [ ] 결산액 > 예산 시 상태 배지 `예산초과` 자동 표시
- [ ] 버전 `v{n}`이 저장마다 증가, 다른 탭에서 열린 공개 뷰가 자동 갱신
- [ ] 공유 링크 복사(실시간/스냅샷/데이터 포함) → 클립보드에 `/s/...` 전체 URL
- [ ] JSON 백업·복원, 초기 데이터 리셋

**공개 `/s/[shareId]`**
- [ ] 편집·추가·삭제·PIN·공유 발급 UI가 DOM에 존재하지 않음
- [ ] 팀 탭·상태 필터·검색 조합 필터링, URL 쿼리 동기화
- [ ] 팀 카드 클릭 → 테이블 필터 + 스크롤
- [ ] 소계 행이 현재 필터 기준으로 정확(§10-4 값과 일치)
- [ ] 차액 색상 규칙(+파랑/−빨강/0회색)
- [ ] 영수증 모달: 이미지·URL·없음 3가지 경우 모두 정상, Esc·포커스 복귀
- [ ] 예산안/결산안 단계 전환, 예결산서(장·관·항) 부분계·총계, 팀 총계, 총괄표
- [ ] 검사 패널에 예산초과 3건(#3·#7·#14)·영수증 누락 1건(#7)·개인선결제 미정산 2건(#7·#11)·거래처 표기 불일치(쿠팡/쿠 팡) 표시
- [ ] CSV: 엑셀에서 한글 깨짐 없음, 현재 필터 반영, 소계 행 포함
- [ ] 인쇄 미리보기: 버튼·필터 숨김, 전체 항목, 증빙 첨부 섹션
- [ ] 미등록 shareId → 안내 화면, `#d=` 해시 링크는 다른 브라우저에서도 동일 데이터 표시

**반응형·접근성**
- [ ] 375px에서 가로 스크롤 없음(예결산서 표 컨테이너 제외), 팀 탭 가로 스크롤, 카드형 리스트 + 하단 소계 바
- [ ] 1280px에서 테이블 중심 레이아웃, sticky 헤더·소계
- [ ] 키보드만으로 탭·필터·모달 조작 가능, 상태는 색 + 텍스트

---

## 부록 A. Supabase 전환용 스키마 (README에 포함)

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
  reason text default '', receipt_kind text, receipt_path text,  -- Storage 버킷 'receipts'
  status text not null default '예산편성', note text default '',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table share_links (
  share_id text primary key, document_id uuid references documents(id) on delete cascade,
  mode text not null check (mode in ('live','snapshot')), snapshot jsonb, created_at timestamptz default now()
);
-- RLS: anon은 share_links 조인 select만 허용, 쓰기는 authenticated(관리자)만.
```

## 부록 B. 이번 범위 밖 (후속 과제 메모)
- 실제 인증(Supabase Auth, 팀별 권한), 다단계 결재(회계 → 총무 → 디렉터)
- 레퍼런스의 `회칙에 묻기`(재정운용규칙 RAG), `계정과목 찾기` 추천
- 품의서 다건·지출보고서 양식 PDF 자동 생성(바인더 고도화)
- 추가경정안 단계 탭(현재는 항목별 `추경 예산` 필드로만 지원)
