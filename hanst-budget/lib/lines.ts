import { newId } from './budgetStore';
import type { BasisLine, BudgetItem, Fund, IncomeItem, SheetStage } from './types';

const nf = new Intl.NumberFormat('ko-KR');

export function blankLine(fund: Fund = '학생회비', partial: Partial<BasisLine> = {}): BasisLine {
  return { id: `ln-${newId()}`, label: '', unitPrice: 0, qty: 1, fund, sign: 1, ...partial };
}

export function lineAmount(l: BasisLine): number {
  return l.sign * l.unitPrice * l.qty;
}

export interface Split {
  학생회비: number;
  비학생회비: number;
  total: number;
}

export function sumLines(lines: BasisLine[]): Split {
  const s: Split = { 학생회비: 0, 비학생회비: 0, total: 0 };
  for (const l of lines) {
    const v = lineAmount(l);
    s[l.fund] += v;
    s.total += v;
  }
  return s;
}

/** 예결산서에 들어가는 문장: 내역(\단가*수량) + … */
export function linesSentence(lines: BasisLine[]): string {
  return lines
    .filter((l) => l.label.trim() || l.unitPrice)
    .map((l, i) => `${i === 0 ? (l.sign < 0 ? '- ' : '') : l.sign < 0 ? ' - ' : ' + '}${l.label.trim() || '내역'}(\\${nf.format(l.unitPrice)}*${nf.format(l.qty)})`)
    .join('');
}

/** 표에 보이는 짧은 요약: 내역 금액 + 내역 금액 */
export function linesSummary(lines: BasisLine[]): string {
  return lines
    .filter((l) => l.label.trim() || l.unitPrice)
    .map((l, i) => `${i === 0 ? (l.sign < 0 ? '- ' : '') : l.sign < 0 ? ' - ' : ' + '}${l.label.trim() || '내역'} ${nf.format(l.unitPrice * l.qty)}`)
    .join('');
}

/** 비율 표기 한 줄: 합계 N원 (학생회비 a · 비학생회비 b) */
export function splitText(s: Split): string {
  const both = s.학생회비 !== 0 && s.비학생회비 !== 0;
  return `합계 ${nf.format(s.total)}원${both ? ` (학생회비 ${nf.format(s.학생회비)} · 비학생회비 ${nf.format(s.비학생회비)})` : ''}`;
}

/* ───────── 주문내역 붙여넣기 ───────── */
const NUM = /(\d[\d,]*)\s*(만|천)?/g;
function toNum(m: RegExpMatchArray): number {
  let v = parseInt(m[1].replace(/,/g, ''), 10);
  if (m[2] === '만') v *= 10000;
  if (m[2] === '천') v *= 1000;
  return v;
}

/**
 * 한 줄에 내역 하나. 지원 형식
 *  - 탭 구분(엑셀): 내역 | 단가 | 수량
 *  - "명찰 1,200원 x 30개", "생수 500 24", "현수막 68,000"
 *  - 쇼핑몰 주문내역처럼 "상품명 / 옵션 … 12,400원 2개"
 */
export function parseOrderText(text: string, fund: Fund): BasisLine[] {
  const out: BasisLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const cells = line.split('\t').map((c) => c.trim());
    if (cells.length >= 2 && /\d/.test(cells[1])) {
      const price = parseInt(cells[1].replace(/[^\d]/g, ''), 10) || 0;
      const qty = parseInt((cells[2] ?? '').replace(/[^\d]/g, ''), 10) || 1;
      if (cells[0] || price) out.push(blankLine(fund, { label: cells[0], unitPrice: price, qty }));
      continue;
    }
    const nums = Array.from(line.matchAll(NUM));
    if (!nums.length) {
      out.push(blankLine(fund, { label: line }));
      continue;
    }
    // 단가 = 수량 표시(개·명·장·x)가 붙지 않은 가장 큰 숫자, 수량 = 그 뒤의 작은 숫자
    const first = nums.findIndex((m) => toNum(m) >= 100) >= 0 ? nums.findIndex((m) => toNum(m) >= 100) : nums.length - 1;
    const price = toNum(nums[first]);
    const after = nums.slice(first + 1).find((m) => toNum(m) < 1000);
    const qty = after ? toNum(after) : 1;
    const label = line.slice(0, nums[first].index).replace(/[\s:·\-\/]+$/, '').trim();
    out.push(blankLine(fund, { label, unitPrice: price, qty: qty || 1 }));
  }
  return out;
}

/* ───────── 단계별 금액 ───────── */

function single(fund: Fund, v: number): Split {
  return { 학생회비: fund === '학생회비' ? v : 0, 비학생회비: fund === '비학생회비' ? v : 0, total: v };
}

export interface StageAmount extends Split {
  /** 이 단계 값이 비어 있음 (결산 전 등) */
  empty: boolean;
  /** 추경이 비어서 예산안 금액을 보여 주는 중 */
  inherited: boolean;
}

export function itemStage(it: BudgetItem, stage: SheetStage): StageAmount {
  const lines = it.lines?.[stage];
  if (lines?.length) return { ...sumLines(lines), empty: false, inherited: false };
  if (stage === '예산안') return { ...single(it.fund, it.budgetAmount), empty: !it.budgetAmount, inherited: false };
  if (stage === '추가경정안') {
    if (it.revisedAmount !== null) return { ...single(it.fund, it.revisedAmount), empty: false, inherited: false };
    return { ...itemStage(it, '예산안'), inherited: true };
  }
  return it.actualAmount === null ? { ...single(it.fund, 0), empty: true, inherited: false } : { ...single(it.fund, it.actualAmount), empty: false, inherited: false };
}

export function incomeStage(i: IncomeItem, stage: SheetStage): StageAmount {
  const lines = i.lines?.[stage];
  if (lines?.length) return { ...sumLines(lines), empty: false, inherited: false };
  if (stage === '예산안') return { ...single(i.fund, i.amount), empty: !i.amount, inherited: false };
  if (stage === '추가경정안') {
    if (i.revisedAmount != null) return { ...single(i.fund, i.revisedAmount), empty: false, inherited: false };
    return { ...incomeStage(i, '예산안'), inherited: true };
  }
  return i.actualAmount === null ? { ...single(i.fund, 0), empty: true, inherited: false } : { ...single(i.fund, i.actualAmount), empty: false, inherited: false };
}

/** 이 단계에 적힌 산출근거 줄. 없으면 기존 금액으로 한 줄을 만들어 준다 (예전 데이터 호환) */
export function linesFor(rowFund: Fund, label: string, lines: BasisLine[] | undefined, amount: StageAmount): BasisLine[] {
  if (lines?.length) return lines;
  if (amount.empty || amount.inherited || !amount.total) return [];
  return [blankLine(rowFund, { label, unitPrice: amount.total })];
}

const dominant = (s: Split, fallback: Fund): Fund => (s.학생회비 === s.비학생회비 ? fallback : s.학생회비 > s.비학생회비 ? '학생회비' : '비학생회비');

export function applyItemLines(it: BudgetItem, stage: SheetStage, lines: BasisLine[]): BudgetItem {
  const s = sumLines(lines);
  const has = lines.length > 0;
  const next: BudgetItem = { ...it, lines: { ...it.lines, [stage]: lines } };
  if (stage === '예산안') {
    next.unitPrice = s.total;
    next.quantity = 1;
    next.fund = dominant(s, it.fund);
    next.basis = linesSentence(lines);
  } else if (stage === '추가경정안') {
    next.revisedAmount = has ? s.total : null;
  } else {
    next.actualAmount = has ? s.total : null;
    if (has && !it.executedAt) next.executedAt = new Date().toISOString().slice(0, 10);
  }
  return next;
}

export function applyIncomeLines(i: IncomeItem, stage: SheetStage, lines: BasisLine[]): IncomeItem {
  const s = sumLines(lines);
  const has = lines.length > 0;
  const next: IncomeItem = { ...i, lines: { ...i.lines, [stage]: lines } };
  if (stage === '예산안') {
    next.amount = s.total;
    next.fund = dominant(s, i.fund);
    next.basis = linesSentence(lines);
  } else if (stage === '추가경정안') next.revisedAmount = has ? s.total : null;
  else next.actualAmount = has ? s.total : null;
  return next;
}

/** 공개 화면용 재원 나눔: 확정 예산(추경 반영) / 결산 */
export function itemFundSplit(it: BudgetItem, which: 'budget' | 'actual'): Split {
  return which === 'budget' ? itemStage(it, '추가경정안') : itemStage(it, '결산안');
}
export function incomeFundSplit(i: IncomeItem, which: 'budget' | 'actual'): Split {
  return which === 'budget' ? incomeStage(i, '추가경정안') : incomeStage(i, '결산안');
}
