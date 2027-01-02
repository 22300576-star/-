import type { SubteamId } from './constants';

/** 예산요청서 한 줄 = 양식 B~S열 */
export interface RequestItem {
  id: string;
  /** B 세부팀 ★ */
  subteam: SubteamId;
  /** 세부팀이 나눠 둔 페이지 (TeamInfo.pages의 id). 엑셀 양식에는 없는 칸 */
  page: string;
  /** C 활용 프로그램 */
  program: string;
  /** D 분류 ★ */
  category: string;
  /** E 품목(내역) ★ */
  item: string;
  /** F 단위 ★ (숫자) */
  qty: number | null;
  /** G 단위명 (개·봉·식 …, 직접 입력 가능) */
  unit: string;
  /** H 단가 ★ (숫자) */
  unitPrice: number | null;
  /** I 배송비 */
  shipping: number | null;
  /** K 산출근거 ★ */
  basis: string;
  /** L 중요도 ★ */
  priority: string;
  /** M 지출 방법 ★ */
  method: string;
  /** N 지출 필요일 ★ (YYYY-MM-DD, 엑셀에서 가져온 글자는 그대로) */
  needDate: string;
  /** O 거래 업체 */
  vendor: string;
  /** P 링크·비고 */
  note: string;
  /** Q 승인액 (본부 회계 작성) */
  approved: number | null;
  /** R 재원 (본부 회계 작성) */
  fund: string;
  /** S 조정 사유 (본부 회계 작성) */
  adjustReason: string;
  createdAt: string;
  updatedAt: string;
}

export type ItemField = Exclude<keyof RequestItem, 'id' | 'createdAt' | 'updatedAt'>;
export type ItemPatch = Partial<Pick<RequestItem, ItemField>>;

export type TeamStatus = 'draft' | 'submitted';

/** 세부팀이 스스로 나누는 예산요청서 페이지 (예: 1차 예산요청서) */
export interface BudgetPage {
  id: string;
  name: string;
}

/** 세부팀별 작성 정보 */
export interface TeamInfo {
  /** 페이지 목록. 늘 하나 이상 있다 */
  pages: BudgetPage[];
  /** 세부팀 작성자 */
  writer: string;
  contact: string;
  status: TeamStatus;
  submittedAt: string | null;
  /** 부팀장이 세부팀에게 남기는 메모 */
  memo: string;
  updatedAt: string | null;
}

/** 서버에 저장되는 기획운영팀 예산요청서 전체 */
export interface BudgetDoc {
  schema: 1;
  /** 저장할 때마다 1씩 오른다 */
  rev: number;
  updatedAt: string | null;
  /** 양식 E4 작성자 (통합본을 내는 부팀장) */
  writer: string;
  /** 양식 H4 연락처 */
  contact: string;
  teams: Record<SubteamId, TeamInfo>;
  /** 저장 순서. 항목번호·내보내기는 세부팀 순서로 묶는다 */
  items: RequestItem[];
}

/** 화면에서 서버로 보내는 변경 단위. 서버가 순서대로 적용한다 */
export type Op =
  | { t: 'add'; item: RequestItem; after?: string | null }
  | { t: 'patch'; id: string; patch: ItemPatch }
  | { t: 'del'; id: string }
  | { t: 'team'; team: SubteamId; patch: Partial<Pick<TeamInfo, 'writer' | 'contact' | 'status' | 'memo'>> }
  | { t: 'meta'; patch: Partial<Pick<BudgetDoc, 'writer' | 'contact'>> }
  | { t: 'import'; team: SubteamId; items: RequestItem[]; mode: 'append' | 'replace'; /** 있으면 그 페이지에만 넣고, 바꾸기도 그 페이지만 */ page?: string }
  | { t: 'page'; team: SubteamId; action: 'add' | 'rename' | 'del'; id: string; name?: string };
