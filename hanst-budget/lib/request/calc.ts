import {
  CATEGORIES, FUNDS, MAX_ROWS, METHODS, PRIORITIES, SCHOOL_FUNDS, SUBTEAMS, TEAM, subteamById, type SubteamId,
} from './constants';
import type { BudgetDoc, ItemField, RequestItem } from './types';

/** 양식 J열: 단위·단가가 숫자면 단위×단가+배송비, 둘 다 비고 배송비만 있으면 배송비, 아니면 빈칸 */
export function amountOf(it: Pick<RequestItem, 'qty' | 'unitPrice' | 'shipping'>): number | null {
  if (it.qty !== null && it.unitPrice !== null) return it.qty * it.unitPrice + (it.shipping ?? 0);
  if (it.qty === null && it.unitPrice === null && it.shipping !== null) return it.shipping;
  return null;
}

const CONTENT_FIELDS: ItemField[] = [
  'program', 'category', 'item', 'qty', 'unit', 'unitPrice', 'shipping', 'basis', 'priority', 'method', 'needDate', 'vendor', 'note', 'approved', 'fund', 'adjustReason',
];

/** 세부팀 말고는 아무것도 안 적은 줄 (내보내지 않는다) */
export function isBlank(it: RequestItem): boolean {
  return CONTENT_FIELDS.every((f) => {
    const v = it[f];
    return v === null || v === '';
  });
}

const teamOrder = (id: SubteamId) => SUBTEAMS.findIndex((s) => s.id === id);

/** 통합 순서: 세부팀 순서대로 묶고, 세부팀 안에서는 작성 순서 */
export function orderedItems(items: RequestItem[]): RequestItem[] {
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => teamOrder(a.it.subteam) - teamOrder(b.it.subteam) || a.i - b.i)
    .map((x) => x.it);
}

export interface Row {
  item: RequestItem;
  /** 엑셀 행 순서 기준 항목번호 (기운-001). 빈 줄은 '' */
  no: string;
  amount: number | null;
}

/** 엑셀로 나갈 줄: 빈 줄을 빼고 통합 순서로, 항목번호는 양식 A열 공식과 같게 */
export function exportRows(items: RequestItem[]): Row[] {
  return orderedItems(items)
    .filter((it) => !isBlank(it))
    .map((item, i) => ({ item, no: `${TEAM.code}-${String(i + 1).padStart(3, '0')}`, amount: amountOf(item) }));
}

export interface Totals {
  count: number;
  total: number;
  prepay: number;
  postpay: number;
  /** 지출 방법 확인 중·미입력 금액 */
  pending: number;
}

export function totalsOf(items: RequestItem[]): Totals {
  const t: Totals = { count: 0, total: 0, prepay: 0, postpay: 0, pending: 0 };
  for (const it of items) {
    if (isBlank(it)) continue;
    t.count += 1;
    const a = amountOf(it);
    if (a === null) continue;
    t.total += a;
    if (it.method === '선결제 필수') t.prepay += a;
    else if (it.method === '후결제 가능') t.postpay += a;
  }
  t.pending = t.total - t.prepay - t.postpay;
  return t;
}

/* ───────── 요약 시트 (요약!A1:J57과 같은 계산) ───────── */

export interface MatrixRow { label: string; cells: number[]; unassigned: number; total: number }
export interface ApprovedRow { label: string; funds: number[]; unassigned: number; approved: number; requested: number; diff: number }

export interface Summary {
  prepay: number;
  postpay: number;
  pending: number;
  total: number;
  /** 학교 증빙 대상 = 재원 교비비·국고 승인액 */
  schoolEvidence: number;
  byCategory: MatrixRow[];
  byCategoryTotal: MatrixRow;
  /** 요청 총액 − 분류별 총계 (0이 아니면 분류가 빠진 줄이 있다) */
  categoryCheck: number;
  bySubteam: MatrixRow[];
  bySubteamTotal: MatrixRow;
  subteamCheck: number;
  approved: ApprovedRow[];
  approvedTotal: ApprovedRow;
  /** 요청금액은 있는데 승인액이 빈 줄 */
  approvalMissing: number;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function matrix(label: string, rows: { amount: number; priority: string }[]): MatrixRow {
  const cells = PRIORITIES.map((p) => sum(rows.filter((r) => r.priority === p).map((r) => r.amount)));
  const total = sum(rows.map((r) => r.amount));
  return { label, cells, unassigned: total - sum(cells), total };
}

function sumMatrix(label: string, rows: MatrixRow[]): MatrixRow {
  return {
    label,
    cells: PRIORITIES.map((_, i) => sum(rows.map((r) => r.cells[i]))),
    unassigned: sum(rows.map((r) => r.unassigned)),
    total: sum(rows.map((r) => r.total)),
  };
}

export function summarize(items: RequestItem[]): Summary {
  const rows = exportRows(items);
  const priced = rows.filter((r) => r.amount !== null).map((r) => ({ ...r.item, amount: r.amount as number }));
  const t = totalsOf(rows.map((r) => r.item));

  const byCategory = CATEGORIES.map((c) => matrix(c.name, priced.filter((p) => p.category === c.name)));
  const byCategoryTotal = sumMatrix('총계', byCategory);
  const bySubteam = SUBTEAMS.map((s) => matrix(s.name, priced.filter((p) => p.subteam === s.id)));
  const bySubteamTotal = sumMatrix('총계', bySubteam);

  const approvedRows = rows.filter((r) => r.item.approved !== null);
  const approved = CATEGORIES.map((c): ApprovedRow => {
    const inCat = approvedRows.filter((r) => r.item.category === c.name);
    const funds = FUNDS.map((f) => sum(inCat.filter((r) => r.item.fund === f).map((r) => r.item.approved as number)));
    const approvedSum = sum(inCat.map((r) => r.item.approved as number));
    const requested = sum(priced.filter((p) => p.category === c.name).map((p) => p.amount));
    return { label: c.name, funds, unassigned: approvedSum - sum(funds), approved: approvedSum, requested, diff: approvedSum - requested };
  });
  const approvedTotal: ApprovedRow = {
    label: '총계',
    funds: FUNDS.map((_, i) => sum(approved.map((r) => r.funds[i]))),
    unassigned: sum(approved.map((r) => r.unassigned)),
    approved: sum(approved.map((r) => r.approved)),
    requested: sum(approved.map((r) => r.requested)),
    diff: sum(approved.map((r) => r.diff)),
  };
  const schoolEvidence = sum(FUNDS.map((f, i) => (SCHOOL_FUNDS.includes(f) ? approvedTotal.funds[i] : 0)));

  return {
    prepay: t.prepay,
    postpay: t.postpay,
    pending: t.pending,
    total: t.total,
    schoolEvidence,
    byCategory,
    byCategoryTotal,
    categoryCheck: t.total - byCategoryTotal.total,
    bySubteam,
    bySubteamTotal,
    subteamCheck: t.total - bySubteamTotal.total,
    approved,
    approvedTotal,
    approvalMissing: rows.filter((r) => r.amount !== null && r.item.approved === null).length,
  };
}

/* ───────── 제출 전 검사 ───────── */

export type IssueLevel = 'error' | 'warn' | 'info';
export interface Issue {
  level: IssueLevel;
  text: string;
  team?: SubteamId;
  itemId?: string;
  fields?: ItemField[];
}

export const FIELD_LABEL: Record<ItemField, string> = {
  subteam: '세부팀', page: '페이지', program: '활용 프로그램', category: '분류', item: '품목(내역)', qty: '단위(숫자)', unit: '단위명',
  unitPrice: '단가', shipping: '배송비', basis: '산출근거', priority: '중요도', method: '지출 방법', needDate: '지출 필요일',
  vendor: '거래 업체', note: '링크·비고', approved: '승인액', fund: '재원', adjustReason: '조정 사유',
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const inList = (list: readonly string[], v: string) => list.includes(v);

/** 한 줄에서 비어 있는 ★ 칸 */
export function missingFields(it: RequestItem): ItemField[] {
  const out: ItemField[] = [];
  if (!it.category) out.push('category');
  if (!it.item.trim()) out.push('item');
  const shippingOnly = it.qty === null && it.unitPrice === null && it.shipping !== null;
  if (!shippingOnly) {
    if (it.qty === null) out.push('qty');
    if (it.unitPrice === null) out.push('unitPrice');
  }
  if (!it.basis.trim()) out.push('basis');
  if (!it.priority) out.push('priority');
  if (!it.method) out.push('method');
  if (!it.needDate) out.push('needDate');
  return out;
}

/** 목록에 없는 값이나 형식이 맞지 않는 칸 */
export function invalidFields(it: RequestItem): ItemField[] {
  const out: ItemField[] = [];
  if (it.category && !inList(CATEGORIES.map((c) => c.name), it.category)) out.push('category');
  if (it.priority && !inList(PRIORITIES, it.priority)) out.push('priority');
  if (it.method && !inList(METHODS, it.method)) out.push('method');
  if (it.needDate && !ISO_DATE.test(it.needDate)) out.push('needDate');
  if (it.fund && !inList(FUNDS, it.fund)) out.push('fund');
  return out;
}

const fieldList = (fs: ItemField[]) => fs.map((f) => FIELD_LABEL[f]).join(', ');

/** 본부 회계 작성 칸 (Q~S): 세부팀 화면에는 없다 */
const ACCOUNTING_FIELDS: ItemField[] = ['approved', 'fund', 'adjustReason'];

/** accounting=false면 세부팀이 볼 수 없는 회계 칸 검사는 뺀다 */
export function itemIssues(it: RequestItem, label: string, accounting = true): Issue[] {
  const out: Issue[] = [];
  const base = { team: it.subteam, itemId: it.id };
  const miss = missingFields(it);
  if (miss.length) out.push({ ...base, level: 'warn', fields: miss, text: `${label} 빈 ★ 칸: ${fieldList(miss)}` });
  const bad = invalidFields(it).filter((f) => accounting || !ACCOUNTING_FIELDS.includes(f));
  if (bad.length) out.push({ ...base, level: 'warn', fields: bad, text: `${label} 목록에 없는 값: ${fieldList(bad)}` });
  if (it.method === '확인 중') out.push({ ...base, level: 'info', fields: ['method'], text: `${label} 지출 방법이 '확인 중'입니다` });
  if (accounting && it.method === '선결제 필수' && it.fund === 'OT비')
    out.push({ ...base, level: 'warn', fields: ['fund'], text: `${label} 선결제 필수인데 재원이 OT비입니다` });
  return out;
}

const rowLabel = (it: RequestItem, no: string) => `${no ? `${no} ` : ''}${it.item.trim() || '(품목 없음)'}`;

/** 통합본 검사: 세부팀 제출 여부, 줄 수, 각 줄의 빈 칸 */
export function docIssues(doc: BudgetDoc): Issue[] {
  const out: Issue[] = [];
  const rows = exportRows(doc.items);
  if (rows.length > MAX_ROWS) out.push({ level: 'error', text: `양식은 ${MAX_ROWS}줄까지입니다. 지금 ${rows.length}줄이라 엑셀로 내보낼 수 없습니다.` });
  if (!doc.writer.trim()) out.push({ level: 'warn', text: '통합본 작성자(양식 E4 ★)가 비어 있습니다' });
  for (const s of SUBTEAMS) {
    const n = rows.filter((r) => r.item.subteam === s.id).length;
    const info = doc.teams[s.id];
    if (!n) out.push({ level: 'info', team: s.id, text: `${s.name}: 아직 적은 항목이 없습니다` });
    else if (info.status !== 'submitted') out.push({ level: 'info', team: s.id, text: `${s.name}: 아직 제출 전입니다 (${n}건)` });
  }
  for (const r of rows) out.push(...itemIssues(r.item, rowLabel(r.item, r.no)));
  return out;
}

/** 세부팀 화면 검사 (번호는 세부팀 안 순서) */
export function teamIssues(doc: BudgetDoc, team: SubteamId): Issue[] {
  const out: Issue[] = [];
  const info = doc.teams[team];
  if (!info.writer.trim()) out.push({ level: 'warn', team, text: '작성자가 비어 있습니다' });
  // 번호는 페이지마다 1번부터 (화면 표와 같게). 페이지가 여럿이면 페이지 이름을 붙인다
  const pages = info.pages;
  for (const p of pages) {
    const prefix = pages.length > 1 ? `${p.name} ` : '';
    doc.items
      .filter((it) => it.subteam === team && it.page === p.id && !isBlank(it))
      .forEach((it, i) => out.push(...itemIssues(it, rowLabel(it, `${prefix}${i + 1}번`), false)));
  }
  return out;
}

export const subteamName = (id: SubteamId) => subteamById(id)?.name ?? id;
