export type TeamId = 'hq' | 'plan' | 'deco' | 'saesum' | 'media' | 'support';
export type Fund = '학생회비' | '비학생회비';
export type PaymentMethod = '공용카드' | '계좌이체' | '개인선결제';
export type StoredStatus = '예산편성' | '지출대기' | '영수증검토' | '정산완료';
export type ItemStatus = StoredStatus | '예산초과';
export type Stage = '예산안' | '결산안';
/** 작성 화면 단계 */
export type SheetStage = '예산안' | '추가경정안' | '결산안';
export type IncomeGwan = '이월금' | '학생경비' | '사업 수익금' | '교비 지원금' | '기타 수입';

export const FUNDS: Fund[] = ['학생회비', '비학생회비'];
export const PAYMENT_METHODS: PaymentMethod[] = ['공용카드', '계좌이체', '개인선결제'];
export const STORED_STATUSES: StoredStatus[] = ['예산편성', '지출대기', '영수증검토', '정산완료'];
export const ITEM_STATUSES: ItemStatus[] = ['예산편성', '지출대기', '영수증검토', '정산완료', '예산초과'];
export const INCOME_GWANS: IncomeGwan[] = ['이월금', '학생경비', '사업 수익금', '교비 지원금', '기타 수입'];

/** 산출근거 한 줄: 내역 × 단가 × 수량, 재원, 더함/뺌 */
export interface BasisLine {
  id: string;
  label: string;
  unitPrice: number;
  qty: number;
  fund: Fund;
  sign: 1 | -1;
}

/** 단계별 산출근거 (예산안·추가경정안·결산안) */
export type StageLines = Partial<Record<SheetStage, BasisLine[]>>;

/** 지출품의서 (증빙) */
export interface Pumui {
  id: string;
  date: string;
  vendor: string;
  detail: string;
  amount: number;
  paidAt: string | null;
  writer: string;
  receipt: Receipt | null;
  createdAt: string;
}

export interface Receipt {
  kind: 'image' | 'url';
  dataUrl?: string;
  url?: string;
  fileName?: string;
  uploadedAt: string;
}

export interface IncomeItem {
  id: string;
  gwan: IncomeGwan;
  name: string;
  fund: Fund;
  amount: number;
  actualAmount: number | null;
  basis: string;
  note: string;
  /** 어느 팀 시트에 적은 수입인지 (없으면 본부팀) */
  teamId?: TeamId;
  /** 장. gwan 필드는 '항'(이월금·학생경비·사업 수익금…), name 필드는 '관' */
  jang?: string;
  lines?: StageLines;
  /** 추가경정 금액 (null/없음 = 예산안 금액 유지) */
  revisedAmount?: number | null;
}

export interface BudgetItem {
  id: string;
  teamId: TeamId;
  hang: string;
  /** 장 (항을 고르기 전에 장만 먼저 고른 경우 보관) */
  jang?: string;
  /** 관 = 사업명. 같은 팀·같은 사업명끼리 한 묶음 */
  name: string;
  /** 산출근거 문장 (lines에서 만들어짐) */
  basis?: string;
  lines?: StageLines;
  pumui?: Pumui[];
  vendor: string;
  fund: Fund;
  unitPrice: number;
  quantity: number;
  unitLabel: string;
  budgetAmount: number;
  revisedAmount: number | null;
  actualAmount: number | null;
  executedAt: string | null;
  paymentMethod: PaymentMethod | null;
  reason: string;
  receipt: Receipt | null;
  status: StoredStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamAllocation {
  teamId: TeamId;
  amount: number;
}

export interface ShareLink {
  shareId: string;
  createdAt: string;
  mode: 'live' | 'snapshot';
  snapshot?: BudgetDocument;
}

export interface DocMeta {
  title: string;
  orgName: string;
  fiscalYear: number;
  version: number;
  updatedAt: string;
}

export interface BudgetDocument {
  meta: DocMeta;
  incomes: IncomeItem[];
  allocations: TeamAllocation[];
  items: BudgetItem[];
  shareLinks: ShareLink[];
}

export interface ItemFilter {
  team: TeamId | 'all';
  statuses: ItemStatus[];
  query: string;
}

export type SortKey = 'default' | 'executedAt' | 'budget' | 'actual' | 'diff';
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}
