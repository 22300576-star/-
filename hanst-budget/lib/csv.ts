import { getAccount } from './accounts';
import { actualOf, confirmedBudget, diffOf, resolveStatus, totalsOf } from './calc';
import { stamp } from './format';
import { getTeam } from './teams';
import type { BudgetItem, TeamId } from './types';

const HEADERS = [
  '집행일자', '팀명', '장', '관', '항(비목)', '세부 항목명', '거래처', '재원', '단가', '수량',
  '예산액', '추경예산', '확정예산', '결산액', '차액', '결제수단', '영수증', '상태', '지출 사유', '비고',
];

function cell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

function receiptLabel(it: BudgetItem): string {
  if (!it.receipt) return '없음';
  if (it.receipt.kind === 'url') return it.receipt.url ?? '있음';
  return '있음(이미지)';
}

export function buildCsv(items: BudgetItem[]): string {
  const lines = [HEADERS.map(cell).join(',')];
  for (const it of items) {
    const a = getAccount(it.hang);
    lines.push(
      [
        it.executedAt ?? '',
        getTeam(it.teamId).name,
        it.jang || a.jang,
        it.name,
        a.hang,
        it.name,
        it.vendor,
        it.fund,
        it.unitPrice,
        it.quantity,
        it.budgetAmount,
        it.revisedAmount ?? '',
        confirmedBudget(it),
        it.actualAmount ?? '',
        it.actualAmount === null ? '' : diffOf(it),
        it.paymentMethod ?? '',
        receiptLabel(it),
        resolveStatus(it),
        it.reason,
        it.note,
      ]
        .map(cell)
        .join(','),
    );
  }
  const t = totalsOf(items);
  const sub: (string | number)[] = new Array(HEADERS.length).fill('');
  sub[0] = '소계';
  sub[5] = `${t.count}건`;
  sub[12] = t.budget;
  sub[13] = items.reduce((s, i) => s + actualOf(i), 0);
  sub[14] = t.diff;
  lines.push(sub.map(cell).join(','));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function downloadCsv(items: BudgetItem[], team: TeamId | 'all') {
  const csv = buildCsv(items);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  // 파일명은 ASCII로: 일부 Chromium 환경에서 한글 download 속성이 'download'로 바뀌는 문제 회피
  a.download = `HanST_2027_budget_${team}_${stamp()}.csv`;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}
