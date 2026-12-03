import { getAccount, hangDescription, JANG_ORDER, INCOME_JANG } from './accounts';
import { incomeFundSplit, itemFundSplit } from './lines';
import { getTeam, TEAMS, teamOrder } from './teams';
import type {
  BudgetDocument,
  BudgetItem,
  Fund,
  IncomeItem,
  ItemFilter,
  ItemStatus,
  SortState,
  StoredStatus,
  TeamId,
} from './types';

/* ───────── 항목 단위 ───────── */

export function confirmedBudget(item: BudgetItem): number {
  return item.revisedAmount ?? item.budgetAmount;
}

export function actualOf(item: BudgetItem): number {
  return item.actualAmount ?? 0;
}

/** 차액 = 확정 예산 − 결산액 (양수 절감, 음수 초과) */
export function diffOf(item: BudgetItem): number {
  return confirmedBudget(item) - actualOf(item);
}

export function resolveStatus(item: BudgetItem): ItemStatus {
  if (actualOf(item) > confirmedBudget(item)) return '예산초과';
  return item.status;
}

/** 결산액·영수증 입력 상태에 따른 상태 자동 제안 */
export function suggestStatus(
  current: StoredStatus,
  actual: number | null,
  hasReceipt: boolean,
): StoredStatus {
  if (current === '정산완료') return current;
  if (actual === null || actual === 0) return current === '예산편성' ? '예산편성' : current;
  return hasReceipt ? '영수증검토' : '지출대기';
}

export function basisText(item: Pick<BudgetItem, 'unitPrice' | 'quantity' | 'unitLabel' | 'basis'>): string {
  if (item.basis?.trim()) return item.basis.trim();
  if (item.quantity === 1) return `${new Intl.NumberFormat('ko-KR').format(item.unitPrice)}원`;
  const nf = new Intl.NumberFormat('ko-KR');
  return `${nf.format(item.unitPrice)}원 × ${nf.format(item.quantity)}${item.unitLabel || ''} = ${nf.format(
    item.unitPrice * item.quantity,
  )}원`;
}

/* ───────── 집계 ───────── */

export interface Totals {
  count: number;
  budget: number;
  actual: number;
  diff: number;
}

export function totalsOf(items: BudgetItem[]): Totals {
  let budget = 0;
  let actual = 0;
  for (const it of items) {
    budget += confirmedBudget(it);
    actual += actualOf(it);
  }
  return { count: items.length, budget, actual, diff: budget - actual };
}

export interface TeamSummary {
  teamId: TeamId;
  name: string;
  color: string;
  allocation: number;
  planned: number;
  actual: number;
  remaining: number;
  rate: number;
  count: number;
  byFund: Record<Fund, number>;
}

/** 팀 배정액. 따로 배정하지 않았으면(0원) 그 팀이 편성한 합계를 예산으로 본다 */
export function allocationOf(doc: BudgetDocument, teamId: TeamId): number {
  const a = doc.allocations.find((x) => x.teamId === teamId)?.amount ?? 0;
  if (a > 0) return a;
  return doc.items.filter((i) => i.teamId === teamId).reduce((s, i) => s + confirmedBudget(i), 0);
}

export function rateOf(actual: number, base: number): number {
  return base > 0 ? (actual / base) * 100 : 0;
}

export function teamSummaries(doc: BudgetDocument): TeamSummary[] {
  return TEAMS.map((t) => {
    const items = doc.items.filter((i) => i.teamId === t.id);
    const tot = totalsOf(items);
    const allocation = allocationOf(doc, t.id);
    const byFund: Record<Fund, number> = { 학생회비: 0, 비학생회비: 0 };
    for (const it of items) {
      const sp = itemFundSplit(it, 'actual');
      byFund.학생회비 += sp.학생회비;
      byFund.비학생회비 += sp.비학생회비;
    }
    return {
      teamId: t.id,
      name: t.name,
      color: t.color,
      allocation,
      planned: tot.budget,
      actual: tot.actual,
      remaining: allocation - tot.actual,
      rate: rateOf(tot.actual, allocation),
      count: items.length,
      byFund,
    };
  });
}

export interface Kpi {
  totalBudget: number;
  totalActual: number;
  remaining: number;
  rate: number;
  incomeTotal: number;
  carryOver: number;
}

export function kpiOf(doc: BudgetDocument): Kpi {
  const totalBudget = TEAMS.reduce((s, t) => s + allocationOf(doc, t.id), 0);
  const totalActual = doc.items.reduce((s, i) => s + actualOf(i), 0);
  return {
    totalBudget,
    totalActual,
    remaining: totalBudget - totalActual,
    rate: rateOf(totalActual, totalBudget),
    incomeTotal: doc.incomes.reduce((s, i) => s + incomeFundSplit(i, 'budget').total, 0),
    carryOver: doc.incomes.filter((i) => i.gwan === '이월금').reduce((s, i) => s + i.amount, 0),
  };
}

/* ───────── 총괄 (수입/지출/잔액 × 재원) ───────── */

export interface FundRow {
  student: number;
  nonStudent: number;
  total: number;
}

function fundRow(student: number, nonStudent: number): FundRow {
  return { student, nonStudent, total: student + nonStudent };
}

export function fundSummary(doc: BudgetDocument, stage: 'budget' | 'actual') {
  const inc = { 학생회비: 0, 비학생회비: 0 } as Record<Fund, number>;
  const exp = { 학생회비: 0, 비학생회비: 0 } as Record<Fund, number>;
  for (const i of doc.incomes) {
    const sp = incomeFundSplit(i, stage);
    inc.학생회비 += sp.학생회비;
    inc.비학생회비 += sp.비학생회비;
  }
  for (const it of doc.items) {
    const sp = itemFundSplit(it, stage);
    exp.학생회비 += sp.학생회비;
    exp.비학생회비 += sp.비학생회비;
  }
  const income = fundRow(inc.학생회비, inc.비학생회비);
  const expense = fundRow(exp.학생회비, exp.비학생회비);
  const balance = fundRow(income.student - expense.student, income.nonStudent - expense.nonStudent);
  return { income, expense, balance };
}

/* ───────── 필터·정렬 ───────── */

function normalize(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase();
}

export function filterItems(items: BudgetItem[], f: ItemFilter): BudgetItem[] {
  const q = normalize(f.query);
  return items.filter((it) => {
    if (f.team !== 'all' && it.teamId !== f.team) return false;
    if (f.statuses.length > 0 && !f.statuses.includes(resolveStatus(it))) return false;
    if (q) {
      const acc = getAccount(it.hang);
      const hay = normalize(`${it.name} ${it.vendor} ${it.reason} ${acc.hang} ${it.note}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortItems(items: BudgetItem[], s: SortState): BudgetItem[] {
  const arr = [...items];
  const dir = s.dir === 'asc' ? 1 : -1;
  const byDefault = (a: BudgetItem, b: BudgetItem) =>
    teamOrder(a.teamId) - teamOrder(b.teamId) ||
    (a.executedAt ?? '9999').localeCompare(b.executedAt ?? '9999') ||
    a.createdAt.localeCompare(b.createdAt);
  arr.sort((a, b) => {
    switch (s.key) {
      case 'executedAt':
        return dir * (a.executedAt ?? '').localeCompare(b.executedAt ?? '') || byDefault(a, b);
      case 'budget':
        return dir * (confirmedBudget(a) - confirmedBudget(b)) || byDefault(a, b);
      case 'actual':
        return dir * (actualOf(a) - actualOf(b)) || byDefault(a, b);
      case 'diff':
        return dir * (diffOf(a) - diffOf(b)) || byDefault(a, b);
      default:
        return byDefault(a, b);
    }
  });
  return arr;
}

export function statusCounts(items: BudgetItem[]): Record<ItemStatus, number> {
  const c: Record<ItemStatus, number> = { 예산편성: 0, 지출대기: 0, 영수증검토: 0, 정산완료: 0, 예산초과: 0 };
  for (const it of items) c[resolveStatus(it)] += 1;
  return c;
}

/* ───────── 장·관·항 계층 (LedgerView) ───────── */

export interface LedgerLine {
  key: string;
  hang: string;
  description: string;
  confirmed: number;
  student: number;
  nonStudent: number;
  total: number;
  basis: string;
  itemIds: string[];
}
export interface LedgerGwan {
  gwan: string;
  lines: LedgerLine[];
  subtotal: Omit<LedgerLine, 'key' | 'hang' | 'description' | 'basis' | 'itemIds'>;
}
export interface LedgerJang {
  jang: string;
  gwans: LedgerGwan[];
}
export interface LedgerSection {
  jangs: LedgerJang[];
  total: LedgerGwan['subtotal'];
}

type Amounts = LedgerGwan['subtotal'];
const zero = (): Amounts => ({ confirmed: 0, student: 0, nonStudent: 0, total: 0 });
function add(a: Amounts, b: Amounts) {
  a.confirmed += b.confirmed;
  a.student += b.student;
  a.nonStudent += b.nonStudent;
  a.total += b.total;
}

function buildSection(
  rows: { jang: string; gwan: string; hang: string; description: string; student: number; nonStudent: number; confirmed: number; value: number; basis: string; id: string }[],
): LedgerSection {
  const jangMap = new Map<string, Map<string, Map<string, LedgerLine>>>();
  for (const r of rows) {
    const gm = jangMap.get(r.jang) ?? new Map<string, Map<string, LedgerLine>>();
    jangMap.set(r.jang, gm);
    const hm = gm.get(r.gwan) ?? new Map<string, LedgerLine>();
    gm.set(r.gwan, hm);
    const line =
      hm.get(r.hang) ??
      ({ key: `${r.gwan}/${r.hang}`, hang: r.hang, description: r.description, confirmed: 0, student: 0, nonStudent: 0, total: 0, basis: '', itemIds: [] } as LedgerLine);
    line.confirmed += r.confirmed;
    line.student += r.student;
    line.nonStudent += r.nonStudent;
    line.total += r.value;
    if (r.basis) line.basis = line.basis ? `${line.basis} + ${r.basis}` : r.basis;
    line.itemIds.push(r.id);
    hm.set(r.hang, line);
  }
  const total = zero();
  const jangs: LedgerJang[] = Array.from(jangMap.entries())
    .sort((a, b) => JANG_ORDER.indexOf(a[0]) - JANG_ORDER.indexOf(b[0]))
    .map(([jang, gm]) => ({
      jang,
      gwans: Array.from(gm.entries()).map(([gwan, hm]) => {
        const lines = Array.from(hm.values());
        const subtotal = zero();
        lines.forEach((l) => add(subtotal, l));
        add(total, subtotal);
        return { gwan, lines, subtotal };
      }),
    }));
  return { jangs, total };
}

export function ledgerExpense(items: BudgetItem[], stage: 'budget' | 'actual'): LedgerSection {
  return buildSection(
    items.map((it) => {
      const a = getAccount(it.hang);
      const sp = itemFundSplit(it, stage);
      const value = sp.total;
      return {
        jang: it.jang || a.jang,
        gwan: it.name.trim() || '관 미지정',
        hang: a.hang,
        description: a.description,
        student: sp.학생회비,
        nonStudent: sp.비학생회비,
        confirmed: confirmedBudget(it),
        value,
        basis: it.basis?.trim() || (value ? `${it.name} ${new Intl.NumberFormat('ko-KR').format(value)}` : ''),
        id: it.id,
      };
    }),
  );
}

export function ledgerIncome(incomes: IncomeItem[], stage: 'budget' | 'actual'): LedgerSection {
  return buildSection(
    incomes.map((i) => {
      const sp = incomeFundSplit(i, stage);
      const value = sp.total;
      return {
        jang: i.jang || INCOME_JANG[i.gwan] || '운영비',
        gwan: i.name.trim() || i.gwan,
        hang: i.gwan,
        description: hangDescription('income', i.gwan),
        student: sp.학생회비,
        nonStudent: sp.비학생회비,
        confirmed: incomeFundSplit(i, 'budget').total,
        value,
        basis: i.basis?.trim() || (value ? `${i.name} ${new Intl.NumberFormat('ko-KR').format(value)}` : ''),
        id: i.id,
      };
    }),
  );
}

/* ───────── 검사 (Audit) ───────── */

export type AuditKind = '입력 누락' | '예산초과' | '영수증 누락' | '팀 편성 초과' | '배정 초과' | '거래처 표기' | '개인선결제 미정산';

export interface AuditIssue {
  kind: AuditKind;
  message: string;
  detail: string;
  itemIds: string[];
  teamId?: TeamId;
}

export function auditDocument(doc: BudgetDocument): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const nf = new Intl.NumberFormat('ko-KR');

  const incomplete = doc.items.filter((i) => !i.hang || !i.name.trim() || i.budgetAmount <= 0);
  if (incomplete.length)
    issues.push({
      kind: '입력 누락',
      message: `관·항·금액 중 비어 있는 줄이 ${incomplete.length}개 있습니다.`,
      detail: incomplete.map((i) => i.name.trim() || '(이름 없음)').join(' / '),
      itemIds: incomplete.map((i) => i.id),
      teamId: incomplete[0]?.teamId,
    });

  const over = doc.items.filter((i) => actualOf(i) > confirmedBudget(i));
  if (over.length)
    issues.push({
      kind: '예산초과',
      message: `확정 예산보다 많이 쓴 항목이 ${over.length}건 있습니다.`,
      detail: over.map((i) => `${i.name}(${nf.format(actualOf(i) - confirmedBudget(i))}원 초과)`).join(' / '),
      itemIds: over.map((i) => i.id),
    });

  const noReceipt = doc.items.filter((i) => actualOf(i) > 0 && !i.receipt && !i.pumui?.length);
  if (noReceipt.length)
    issues.push({
      kind: '영수증 누락',
      message: `결산 금액은 있는데 품의서(영수증)가 없는 항이 ${noReceipt.length}개 있습니다.`,
      detail: noReceipt.map((i) => i.name).join(' / '),
      itemIds: noReceipt.map((i) => i.id),
    });

  for (const t of teamSummaries(doc)) {
    if (t.planned > t.allocation)
      issues.push({
        kind: '팀 편성 초과',
        message: `${t.name}의 항목 편성 합계가 배정 예산을 넘습니다.`,
        detail: `편성 ${nf.format(t.planned)}원 / 배정 ${nf.format(t.allocation)}원`,
        itemIds: doc.items.filter((i) => i.teamId === t.teamId).map((i) => i.id),
        teamId: t.teamId,
      });
  }

  const k = kpiOf(doc);
  if (k.incomeTotal > 0 && k.totalBudget > k.incomeTotal)
    issues.push({
      kind: '배정 초과',
      message: '팀 배정 예산 합계가 수입 총계를 넘습니다.',
      detail: `배정 ${nf.format(k.totalBudget)}원 / 수입 ${nf.format(k.incomeTotal)}원`,
      itemIds: [],
    });

  const vendors = new Map<string, Set<string>>();
  const vendorItems = new Map<string, string[]>();
  for (const i of doc.items) {
    const v = i.vendor.trim();
    if (!v || v === '미정') continue;
    const key = normalize(v);
    const set = vendors.get(key) ?? new Set<string>();
    set.add(v);
    vendors.set(key, set);
    vendorItems.set(key, [...(vendorItems.get(key) ?? []), i.id]);
  }
  for (const [key, set] of Array.from(vendors.entries())) {
    if (set.size > 1)
      issues.push({
        kind: '거래처 표기',
        message: '같은 거래처를 다르게 적었습니다. 하나로 맞추면 결산안이 깔끔해집니다.',
        detail: Array.from(set).join(' / '),
        itemIds: vendorItems.get(key) ?? [],
      });
  }

  const personal = doc.items.filter((i) => i.paymentMethod === '개인선결제' && i.status !== '정산완료');
  if (personal.length)
    issues.push({
      kind: '개인선결제 미정산',
      message: `개인이 먼저 결제했지만 아직 정산되지 않은 항목이 ${personal.length}건 있습니다.`,
      detail: personal.map((i) => `${i.name}(${getTeam(i.teamId).name})`).join(' / '),
      itemIds: personal.map((i) => i.id),
    });

  return issues;
}
