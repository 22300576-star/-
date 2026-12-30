import { matchSubteam, patchFromColumns, isEmptyPatch, type ImportedRow } from './xlsx';

/** 엑셀·구글 시트에서 복사한 글(탭 구분, 따옴표 안 줄바꿈 포함)을 칸 배열로 */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell === '') quoted = true;
    else if (ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export const PASTE_COLUMNS = 'ABCDEFGHIJKLMNOPQRS'.split('');

/** 붙여넣은 첫 칸이 어느 열인지 짐작: 항목번호(기운-001)면 A, 세부팀 이름이면 B, 아니면 C */
export function guessStartColumn(rows: string[][]): string {
  const first = rows.map((r) => (r[0] ?? '').trim()).filter(Boolean);
  if (!first.length) return 'C';
  if (first.every((v) => /^[^\s-]+-\d{3}$/.test(v))) return 'A';
  if (first.filter((v) => matchSubteam(v)).length >= Math.ceil(first.length / 2)) return 'B';
  return 'C';
}

/** 시작 열에 맞춰 각 줄을 양식 열(B~S)에 놓는다. 머리글 줄(품목·단가 같은 글자)은 건너뛴다 */
export function rowsFromPaste(rows: string[][], start: string): ImportedRow[] {
  const offset = PASTE_COLUMNS.indexOf(start);
  if (offset < 0) return [];
  const out: ImportedRow[] = [];
  for (const cells of rows) {
    const get = (col: string) => {
      const v = cells[PASTE_COLUMNS.indexOf(col) - offset];
      return v === undefined ? null : v;
    };
    if (cells.some((c) => /★|\(자동\)|^항목번호$|^링크·비고$/.test(c.trim()))) continue;
    const { subteamText, patch } = patchFromColumns(get);
    if (isEmptyPatch(patch)) continue;
    out.push({ subteamText, subteam: matchSubteam(subteamText), patch });
  }
  return out;
}
