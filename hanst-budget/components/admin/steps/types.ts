import type { BudgetDocument, BudgetItem, DocMeta, IncomeItem, ShareLink, TeamAllocation, TeamId } from '@/lib/types';

export type StepId = 'info' | 'income' | 'alloc' | 'plan' | 'settle' | 'review';

export interface Actions {
  updateMeta: (m: Partial<Pick<DocMeta, 'title' | 'orgName' | 'fiscalYear'>>) => Promise<boolean>;
  saveItem: (item: BudgetItem) => Promise<boolean>;
  saveItems: (items: BudgetItem[]) => Promise<boolean>;
  deleteItem: (item: BudgetItem) => Promise<boolean>;
  saveIncome: (income: IncomeItem) => Promise<boolean>;
  deleteIncome: (income: IncomeItem) => Promise<boolean>;
  setAllocations: (a: TeamAllocation[]) => Promise<boolean>;
  createShareLink: (mode: 'live' | 'snapshot') => Promise<ShareLink | null>;
  openDetail: (item: BudgetItem) => void;
  confirmDelete: (item: BudgetItem) => void;
  toast: (msg: string, kind?: 'success' | 'error') => void;
}

export interface StepProps {
  doc: BudgetDocument;
  act: Actions;
  goto: (step: StepId, opts?: { team?: TeamId; highlight?: string }) => void;
  team: TeamId;
  setTeam: (t: TeamId) => void;
  highlightId: string | null;
}
