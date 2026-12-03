import { EXPENSE_ACCOUNTS, accountKey } from './accounts';
import { parseAmount } from './format';

export interface PastedRow {
  name: string;
  hang: string;
  unitPrice: number;
  quantity: number;
  unitLabel: string;
  note: string;
  hangRaw: string;
}

/** 항 이름(예: '인쇄비')이나 '관/항' 키를 카탈로그 키로 바꾼다. 못 찾으면 '' */
export function matchHang(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  const exact = EXPENSE_ACCOUNTS.find((a) => accountKey(a) === v || a.hang === v);
  if (exact) return accountKey(exact);
  const loose = EXPENSE_ACCOUNTS.find((a) => a.hang.replace(/\s/g, '') === v.replace(/\s/g, ''));
  return loose ? accountKey(loose) : '';
}

/**
 * 엑셀·구글시트에서 복사한 표(탭 구분)를 항목으로 변환.
 * 열 순서: 세부 항목명 | 비목 | 단가 | 수량 | 단위 | 비고  (비목 이후는 생략 가능)
 * 첫 줄이 머리글(항목명/비목/단가…)이면 건너뜀.
 */
export function parsePastedItems(text: string): PastedRow[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const rows: PastedRow[] = [];
  lines.forEach((line, idx) => {
    const cols = line.includes('\t') ? line.split('\t') : line.split(/\s{2,}|,(?=\S)/);
    const [name = '', hang = '', price = '', qty = '', unit = '', note = ''] = cols.map((c) => c.trim());
    if (idx === 0 && /항목|품목|이름/.test(name) && /단가|비목|금액/.test(cols.join(''))) return;
    if (!name) return;
    rows.push({
      name: name.slice(0, 40),
      hang: matchHang(hang),
      hangRaw: hang,
      unitPrice: parseAmount(price),
      quantity: Math.max(1, parseAmount(qty) || 1),
      unitLabel: unit || '개',
      note,
    });
  });
  return rows;
}
