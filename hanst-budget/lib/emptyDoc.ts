import { TEAM_IDS } from './teams';
import type { BudgetDocument } from './types';

export const DEFAULT_TITLE = '2027 한동대학교 한스트(HanST) 예결산안';
export const DEFAULT_ORG = '2027 한스트 기획운영팀';

/** 아무 데이터도 없는 빈 문서. 6개 팀은 배정 0원으로만 준비 */
export function createEmptyDocument(): BudgetDocument {
  const now = new Date().toISOString();
  return {
    meta: { title: DEFAULT_TITLE, orgName: DEFAULT_ORG, fiscalYear: 2027, version: 1, updatedAt: now },
    incomes: [],
    allocations: TEAM_IDS.map((teamId) => ({ teamId, amount: 0 })),
    items: [],
    shareLinks: [{ shareId: 'hanst-2027', createdAt: now, mode: 'live' }],
  };
}

export function isEmptyDocument(doc: BudgetDocument): boolean {
  return doc.items.length === 0 && doc.incomes.length === 0 && doc.allocations.every((a) => a.amount === 0);
}
