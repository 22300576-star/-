import { newId } from './budgetStore';
import type { BudgetItem, IncomeItem, IncomeGwan, TeamId } from './types';

export function blankItem(teamId: TeamId, partial: Partial<BudgetItem> = {}): BudgetItem {
  const now = new Date().toISOString();
  const unitPrice = partial.unitPrice ?? 0;
  const quantity = partial.quantity ?? 1;
  return {
    id: `it-${newId()}`,
    teamId,
    hang: '',
    name: '',
    vendor: '',
    fund: '비학생회비',
    unitPrice,
    quantity,
    unitLabel: '개',
    budgetAmount: unitPrice * quantity,
    revisedAmount: null,
    actualAmount: null,
    executedAt: null,
    paymentMethod: null,
    reason: '',
    receipt: null,
    status: '예산편성',
    note: '',
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function blankIncome(partial: { gwan?: IncomeGwan; name?: string } = {}): IncomeItem {
  return {
    id: `inc-${newId()}`,
    gwan: partial.gwan ?? '학생경비',
    name: partial.name ?? '',
    fund: partial.gwan === '교비 지원금' || partial.gwan === '사업 수익금' ? '비학생회비' : '학생회비',
    amount: 0,
    actualAmount: null,
    basis: '',
    note: '',
  };
}
