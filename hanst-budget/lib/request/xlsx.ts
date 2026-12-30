import JSZip from 'jszip';
import { CATEGORIES, FIRST_ROW, FUNDS, MAX_ROWS, PRIORITIES, SUBTEAMS, TEAM, subteamById, type SubteamId } from './constants';
import { exportRows, summarize } from './calc';
import { cleanNumber, cleanText } from './model';
import type { ItemPatch, RequestItem } from './types';

/**
 * 본부가 준 예산요청서 양식(public/templates)을 그대로 열어 값만 채운다.
 * 서식·드롭다운·조건부 서식·수식은 손대지 않고, 수식 칸에는 계산 결과(캐시값)만 넣는다.
 * 엑셀이 열 때 다시 계산하도록 fullCalcOnLoad도 켠다.
 */
export const TEMPLATE_URL = '/templates/hanst-2027-budget-request.xlsx';

const SHEET = { request: 'xl/worksheets/sheet1.xml', summary: 'xl/worksheets/sheet2.xml', settings: 'xl/worksheets/sheet3.xml' };
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const numText = (n: number) => (Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(15))));

function strCell(ref: string, style: string, text: string): string {
  const t = cleanText(text, 32000);
  return t ? `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(t)}</t></is></c>` : `<c r="${ref}" s="${style}"/>`;
}
const numCell = (ref: string, style: string, n: number | null) =>
  n === null ? `<c r="${ref}" s="${style}"/>` : `<c r="${ref}" s="${style}"><v>${numText(n)}</v></c>`;

const cellRe = (ref: string) => new RegExp(`<c r="${ref}"(?:\\s[^>]*?)?(?:/>|>[\\s\\S]*?</c>)`);

function replaceCell(xml: string, ref: string, make: (old: string) => string): string {
  const re = cellRe(ref);
  const m = xml.match(re);
  if (!m) throw new Error(`양식에서 ${ref} 칸을 찾지 못했습니다`);
  return xml.replace(re, () => make(m[0]));
}

const styleOf = (cell: string) => cell.match(/\ss="(\d+)"/)?.[1] ?? '0';

/** 수식은 그대로 두고 계산 결과만 바꾼다. 빈 결과("")는 글자형 빈값 */
function withValue(cell: string, value: number | string): string {
  const open = (cell.match(/^<c\b[^>]*?(?=\/?>)/)?.[0] ?? '<c').replace(/\st="[^"]*"/, '');
  const f = cell.match(/<f\b[^>]*\/>|<f\b[^>]*>[\s\S]*?<\/f>/)?.[0] ?? '';
  return typeof value === 'number' ? `${open}>${f}<v>${numText(value)}</v></c>` : `${open} t="str">${f}<v>${esc(value)}</v></c>`;
}

/** 엑셀 TEXT(x,"#,##0") */
function textComma(x: number): string {
  const r = Math.sign(x) * Math.round(Math.abs(x));
  return `${r < 0 ? '-' : ''}${Math.abs(r).toLocaleString('en-US')}`;
}

/** 'YYYY-MM-DD' → 엑셀 날짜 일련번호 (2027-01-01 = 46388) */
export function dateSerial(iso: string): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(t) ? null : Math.round((t - Date.UTC(1899, 11, 30)) / 86400000);
}

export function serialDate(serial: number): string {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
  return d.toISOString().slice(0, 10);
}

function requestRow(rowXml: string, r: number, it: RequestItem, no: string, amount: number | null): string {
  const name = subteamById(it.subteam)?.name ?? '';
  const serial = it.needDate ? dateSerial(it.needDate) : null;
  const cells: [string, (old: string) => string][] = [
    ['A', (o) => withValue(o, no)],
    ['B', (o) => strCell(`B${r}`, styleOf(o), name)],
    ['C', (o) => strCell(`C${r}`, styleOf(o), it.program)],
    ['D', (o) => strCell(`D${r}`, styleOf(o), it.category)],
    ['E', (o) => strCell(`E${r}`, styleOf(o), it.item)],
    ['F', (o) => numCell(`F${r}`, styleOf(o), it.qty)],
    ['G', (o) => strCell(`G${r}`, styleOf(o), it.unit)],
    ['H', (o) => numCell(`H${r}`, styleOf(o), it.unitPrice)],
    ['I', (o) => numCell(`I${r}`, styleOf(o), it.shipping)],
    ['J', (o) => withValue(o, amount ?? '')],
    ['K', (o) => strCell(`K${r}`, styleOf(o), it.basis)],
    ['L', (o) => strCell(`L${r}`, styleOf(o), it.priority)],
    ['M', (o) => strCell(`M${r}`, styleOf(o), it.method)],
    ['N', (o) => (serial !== null ? numCell(`N${r}`, styleOf(o), serial) : strCell(`N${r}`, styleOf(o), it.needDate))],
    ['O', (o) => strCell(`O${r}`, styleOf(o), it.vendor)],
    ['P', (o) => strCell(`P${r}`, styleOf(o), it.note)],
    ['Q', (o) => numCell(`Q${r}`, styleOf(o), it.approved)],
    ['R', (o) => strCell(`R${r}`, styleOf(o), it.fund)],
    ['S', (o) => strCell(`S${r}`, styleOf(o), it.adjustReason)],
  ];
  return cells.reduce((xml, [col, make]) => replaceCell(xml, `${col}${r}`, make), rowXml);
}

/** 요약 시트 수식 칸의 계산 결과 (요약!A1:J57) */
function summaryValues(items: RequestItem[]): Map<string, number | string> {
  const S = summarize(items);
  const v = new Map<string, number | string>();
  v.set('A1', `${TEAM.name} 예산 요약 `);
  v.set('B5', S.prepay);
  v.set('E5', S.postpay);
  v.set('H5', S.schoolEvidence);
  v.set('A6', `지출 방법 확인 중·미입력 금액: ${textComma(S.total - S.prepay - S.postpay)}원   |   학교 증빙 대상은 재원이 교비비·국고인 승인액입니다.`);
  const P = ['B', 'C', 'D'];
  for (const row of [9, 26]) PRIORITIES.forEach((p, i) => v.set(`${P[i]}${row}`, p));
  const matrixRows = (first: number, count: number, rows: ReturnType<typeof summarize>['byCategory']) => {
    for (let k = 0; k < count; k++) {
      const r = first + k;
      const m = rows[k];
      v.set(`A${r}`, m ? m.label : '');
      P.forEach((c, i) => v.set(`${c}${r}`, m ? m.cells[i] : ''));
      v.set(`E${r}`, m ? m.unassigned : '');
      v.set(`F${r}`, m ? m.total : '');
    }
  };
  matrixRows(10, 11, S.byCategory);
  P.forEach((c, i) => v.set(`${c}21`, S.byCategoryTotal.cells[i]));
  v.set('E21', S.byCategoryTotal.unassigned);
  v.set('F21', S.byCategoryTotal.total);
  v.set('D22', S.categoryCheck);
  matrixRows(27, 12, S.bySubteam);
  P.forEach((c, i) => v.set(`${c}39`, S.bySubteamTotal.cells[i]));
  v.set('E39', S.bySubteamTotal.unassigned);
  v.set('F39', S.bySubteamTotal.total);
  v.set('D40', S.subteamCheck);
  const F = ['B', 'C', 'D', 'E', 'F'];
  FUNDS.forEach((f, i) => v.set(`${F[i]}44`, f));
  for (let k = 0; k < 11; k++) {
    const r = 45 + k;
    const a = S.approved[k];
    v.set(`A${r}`, a ? a.label : '');
    F.forEach((c, i) => v.set(`${c}${r}`, a ? a.funds[i] : ''));
    v.set(`G${r}`, a ? a.unassigned : '');
    v.set(`H${r}`, a ? a.approved : '');
    v.set(`I${r}`, a ? a.requested : '');
    v.set(`J${r}`, a ? a.diff : '');
  }
  const T = S.approvedTotal;
  F.forEach((c, i) => v.set(`${c}56`, T.funds[i]));
  v.set('G56', T.unassigned);
  v.set('H56', T.approved);
  v.set('I56', T.requested);
  v.set('J56', T.diff);
  v.set('D57', S.approvalMissing);
  return v;
}

export interface ExportInput {
  writer: string;
  contact: string;
  items: RequestItem[];
}

export async function buildRequestXlsx(template: ArrayBuffer, input: ExportInput): Promise<Blob> {
  const rows = exportRows(input.items);
  if (rows.length > MAX_ROWS) throw new Error(`양식은 ${MAX_ROWS}줄까지입니다 (지금 ${rows.length}줄)`);
  const zip = await JSZip.loadAsync(template);
  const read = async (path: string) => {
    const f = zip.file(path);
    if (!f) throw new Error(`양식 파일에 ${path}가 없습니다`);
    return f.async('string');
  };

  /* 예산요청서 시트 */
  let req = await read(SHEET.request);
  req = replaceCell(req, 'B4', (o) => strCell('B4', styleOf(o), TEAM.name));
  req = replaceCell(req, 'E4', (o) => strCell('E4', styleOf(o), input.writer));
  req = replaceCell(req, 'H4', (o) => strCell('H4', styleOf(o), input.contact));
  const used = rows.filter((r) => r.amount !== null);
  const total = used.reduce((a, r) => a + (r.amount as number), 0);
  const byMethod = (m: string) => used.filter((r) => r.item.method === m).reduce((a, r) => a + (r.amount as number), 0);
  req = replaceCell(req, 'B5', (o) => withValue(o, total));
  req = replaceCell(req, 'E5', (o) => withValue(o, byMethod('선결제 필수')));
  req = replaceCell(req, 'H5', (o) => withValue(o, byMethod('후결제 가능')));
  rows.forEach((row, k) => {
    const r = FIRST_ROW + k;
    const re = new RegExp(`<row r="${r}"[^>]*>[\\s\\S]*?</row>`);
    const m = req.match(re);
    if (!m) throw new Error(`양식에서 ${r}행을 찾지 못했습니다`);
    const next = requestRow(m[0], r, row.item, row.no, row.amount);
    req = req.replace(re, () => next);
  });
  zip.file(SHEET.request, req);

  /* 설정 시트: 세부팀 목록(L4:L15)을 기획운영팀 세부팀으로 */
  let set = await read(SHEET.settings);
  for (let k = 0; k < 12; k++) {
    const ref = `L${4 + k}`;
    set = replaceCell(set, ref, (o) => strCell(ref, styleOf(o), SUBTEAMS[k]?.name ?? ''));
  }
  zip.file(SHEET.settings, set);

  /* 요약 시트: 수식 칸 계산 결과 */
  const values = summaryValues(rows.map((r) => r.item));
  let sum = await read(SHEET.summary);
  // 닫는 태그가 있는 칸만 잡는다 ([^>/]*: 스스로 닫는 빈칸 <c …/>는 건너뜀)
  sum = sum.replace(/<c r="([A-Z]+\d+)"[^>/]*>[\s\S]*?<\/c>/g, (cell: string, ref: string) =>
    cell.includes('<f') && values.has(ref) ? withValue(cell, values.get(ref) as number | string) : cell,
  );
  zip.file(SHEET.summary, sum);

  /* 열 때 다시 계산 */
  const wb = await read('xl/workbook.xml');
  zip.file(
    'xl/workbook.xml',
    wb.replace(/<calcPr\b([^>]*?)\/>/, (m, attrs: string) => (/fullCalcOnLoad=/.test(attrs) ? m : `<calcPr${attrs} fullCalcOnLoad="1"/>`)),
  );

  return zip.generateAsync({ type: 'blob', mimeType: XLSX_MIME, compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function downloadRequestXlsx(input: ExportInput, filename: string): Promise<void> {
  const res = await fetch(TEMPLATE_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error('양식 파일을 불러오지 못했습니다');
  const blob = await buildRequestXlsx(await res.arrayBuffer(), input);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ───────── 가져오기: 같은 양식으로 작성한 엑셀 ───────── */

export interface ImportedRow {
  /** B열 세부팀 글자 그대로 */
  subteamText: string;
  /** 알아본 세부팀 (모르면 null) */
  subteam: SubteamId | null;
  patch: ItemPatch;
}

export interface ImportedFile {
  team: string;
  writer: string;
  contact: string;
  rows: ImportedRow[];
}

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

export function matchSubteam(text: string): SubteamId | null {
  const n = norm(text);
  if (!n) return null;
  return SUBTEAMS.find((s) => norm(s.name) === n || s.id === n)?.id ?? null;
}

/** "2027.2.3", "2027/02/03" → "2027-02-03". 모르는 글자는 그대로 */
export function normalizeDate(text: string): string {
  const s = text.trim();
  const m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if (/^\d{5}(\.\d+)?$/.test(s)) return serialDate(Number(s));
  return s;
}

/** 칸 값(글자 또는 숫자)을 항목 패치로 바꾼다. 붙여넣기에서도 쓴다 */
export function patchFromColumns(get: (col: string) => string | number | null): { subteamText: string; patch: ItemPatch } {
  const text = (col: string, max = 300) => {
    const v = get(col);
    return v === null ? '' : cleanText(typeof v === 'number' ? numText(v) : v, max).trim();
  };
  const number = (col: string) => cleanNumber(get(col));
  const needRaw = get('N');
  const patch: ItemPatch = {
    program: text('C'),
    category: text('D'),
    item: text('E'),
    qty: number('F'),
    unit: text('G'),
    unitPrice: number('H'),
    shipping: number('I'),
    basis: text('K', 1000),
    priority: text('L'),
    method: text('M'),
    needDate: typeof needRaw === 'number' ? serialDate(needRaw) : normalizeDate(text('N')),
    vendor: text('O'),
    note: text('P', 1000),
    approved: number('Q'),
    fund: text('R'),
    adjustReason: text('S', 500),
  };
  return { subteamText: text('B'), patch };
}

export const isEmptyPatch = (p: ItemPatch) => Object.values(p).every((v) => v === null || v === '' || v === undefined);

function textOf(el: Element | null | undefined): string {
  if (!el) return '';
  return Array.from(el.getElementsByTagNameNS('*', 't'))
    .map((t) => t.textContent ?? '')
    .join('');
}

function colOf(ref: string): string {
  return ref.replace(/\d+$/, '');
}

export async function parseRequestXlsx(file: ArrayBuffer): Promise<ImportedFile> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('엑셀(.xlsx) 파일이 아닙니다');
  }
  const xml = async (path: string) => {
    const f = zip.file(path);
    return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null;
  };
  const wb = await xml('xl/workbook.xml');
  const rels = await xml('xl/_rels/workbook.xml.rels');
  if (!wb) throw new Error('엑셀 통합 문서 정보를 읽지 못했습니다');
  const sheets = Array.from(wb.getElementsByTagNameNS('*', 'sheet'));
  const sheet = sheets.find((s) => s.getAttribute('name')?.trim() === '예산요청서') ?? sheets[0];
  if (!sheet) throw new Error('시트를 찾지 못했습니다');
  const rid = sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? sheet.getAttribute('r:id');
  const rel = rels ? Array.from(rels.getElementsByTagNameNS('*', 'Relationship')).find((r) => r.getAttribute('Id') === rid) : undefined;
  const target = rel?.getAttribute('Target') ?? 'worksheets/sheet1.xml';
  const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  const ws = await xml(path);
  if (!ws) throw new Error('예산요청서 시트를 읽지 못했습니다');

  const sst = await xml('xl/sharedStrings.xml');
  const shared = sst ? Array.from(sst.getElementsByTagNameNS('*', 'si')).map((si) => textOf(si)) : [];

  const value = (c: Element): string | number | null => {
    const t = c.getAttribute('t');
    const v = c.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
    if (t === 's') return shared[Number(v)] ?? '';
    if (t === 'inlineStr') return textOf(c.getElementsByTagNameNS('*', 'is')[0]);
    if (t === 'str' || t === 'e') return v;
    if (t === 'b') return v === '1' ? 'TRUE' : 'FALSE';
    if (v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : v;
  };

  const byRow = new Map<number, Map<string, string | number | null>>();
  for (const row of Array.from(ws.getElementsByTagNameNS('*', 'row'))) {
    const r = Number(row.getAttribute('r'));
    const cells = new Map<string, string | number | null>();
    for (const c of Array.from(row.getElementsByTagNameNS('*', 'c'))) {
      const ref = c.getAttribute('r');
      if (ref) cells.set(colOf(ref), value(c));
    }
    byRow.set(r, cells);
  }
  const head = byRow.get(4);
  const headText = (col: string) => {
    const v = head?.get(col);
    return v === null || v === undefined ? '' : String(v).trim();
  };

  const rows: ImportedRow[] = [];
  for (const [r, cells] of Array.from(byRow.entries()).sort((a, b) => a[0] - b[0])) {
    if (r < FIRST_ROW) continue;
    const { subteamText, patch } = patchFromColumns((col) => cells.get(col) ?? null);
    if (isEmptyPatch(patch)) continue;
    rows.push({ subteamText, subteam: matchSubteam(subteamText), patch });
  }
  return { team: headText('B'), writer: headText('E'), contact: headText('H'), rows };
}

export const CATEGORY_NAMES: readonly string[] = CATEGORIES.map((c) => c.name);
