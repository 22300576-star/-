import { SUBTEAMS, type SubteamId } from './constants';
import type { BudgetDoc, BudgetPage, ItemField, ItemPatch, Op, RequestItem, TeamInfo } from './types';

/** 서버가 받아 주는 최대 줄 수 (양식은 200줄, 넘치면 화면에서 막는다) */
export const HARD_ITEM_LIMIT = 400;

const TEXT_LIMIT: Record<string, number> = { basis: 1000, note: 1000, adjustReason: 500, memo: 1000 };
const ID_RE = /^[A-Za-z0-9_-]{6,40}$/;

/** 세부팀 하나가 만들 수 있는 페이지 수 */
export const MAX_PAGES = 20;
export const DEFAULT_PAGE: BudgetPage = { id: 'p1', name: '1차 예산요청서' };
const PAGE_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

const TEXT_FIELDS = ['page', 'program', 'category', 'item', 'unit', 'basis', 'priority', 'method', 'needDate', 'vendor', 'note', 'fund', 'adjustReason'] as const;
const NUM_FIELDS = ['qty', 'unitPrice', 'shipping', 'approved'] as const;

export const isSubteamId = (v: unknown): v is SubteamId => typeof v === 'string' && SUBTEAMS.some((s) => s.id === v);

/** XML(엑셀)에 넣을 수 없는 제어 문자를 지우고 길이를 자른다 */
export function cleanText(v: unknown, max = 300): string {
  if (v === null || v === undefined) return '';
  // eslint-disable-next-line no-control-regex
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').slice(0, max);
}

/** "12,000원" → 12000, 빈칸 → null, 숫자가 아니면 null */
export function cleanNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v < 1e12 ? v : null;
  const s = String(v).replace(/[,\s원₩]/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n < 1e12 ? n : null;
}

export function emptyTeamInfo(): TeamInfo {
  return { pages: [{ ...DEFAULT_PAGE }], writer: '', contact: '', status: 'draft', submittedAt: null, memo: '', updatedAt: null };
}

export function emptyDoc(): BudgetDoc {
  const teams = {} as Record<SubteamId, TeamInfo>;
  for (const s of SUBTEAMS) teams[s.id] = emptyTeamInfo();
  return { schema: 1, rev: 0, updatedAt: null, writer: '', contact: '', teams, items: [] };
}

export function blankItem(subteam: SubteamId, id: string, now: string, init: ItemPatch = {}): RequestItem {
  return {
    id,
    subteam,
    page: '',
    program: '',
    category: '',
    item: '',
    qty: null,
    unit: '',
    unitPrice: null,
    shipping: null,
    basis: '',
    priority: '',
    method: '',
    needDate: '',
    vendor: '',
    note: '',
    approved: null,
    fund: '',
    adjustReason: '',
    ...init,
    createdAt: now,
    updatedAt: now,
  };
}

/** 받은 패치에서 아는 칸만 골라 형식을 맞춘다 */
export function cleanPatch(raw: unknown): ItemPatch {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: ItemPatch = {};
  for (const f of TEXT_FIELDS) if (f in src) out[f] = cleanText(src[f], TEXT_LIMIT[f] ?? (f === 'page' ? 40 : 300));
  for (const f of NUM_FIELDS) if (f in src) out[f] = cleanNumber(src[f]);
  if ('subteam' in src && isSubteamId(src.subteam)) out.subteam = src.subteam;
  return out;
}

export function cleanItem(raw: unknown, now: string): RequestItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  if (typeof src.id !== 'string' || !ID_RE.test(src.id) || !isSubteamId(src.subteam)) return null;
  const created = typeof src.createdAt === 'string' ? src.createdAt.slice(0, 40) : now;
  const item = blankItem(src.subteam, src.id, created, cleanPatch(src));
  item.updatedAt = typeof src.updatedAt === 'string' ? src.updatedAt.slice(0, 40) : now;
  return item;
}

function cleanTeam(raw: unknown): TeamInfo {
  const t = emptyTeamInfo();
  if (!raw || typeof raw !== 'object') return t;
  const src = raw as Record<string, unknown>;
  const pages: BudgetPage[] = [];
  for (const p of Array.isArray(src.pages) ? src.pages : []) {
    const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id : '';
    if (!PAGE_ID_RE.test(id) || pages.some((x) => x.id === id) || pages.length >= MAX_PAGES) continue;
    pages.push({ id, name: cleanPageName(o.name) || `${pages.length + 1}차 예산요청서` });
  }
  if (pages.length) t.pages = pages;
  t.writer = cleanText(src.writer, 60);
  t.contact = cleanText(src.contact, 60);
  t.status = src.status === 'submitted' ? 'submitted' : 'draft';
  t.submittedAt = typeof src.submittedAt === 'string' ? src.submittedAt.slice(0, 40) : null;
  t.memo = cleanText(src.memo, TEXT_LIMIT.memo);
  t.updatedAt = typeof src.updatedAt === 'string' ? src.updatedAt.slice(0, 40) : null;
  return t;
}

export const cleanPageName = (v: unknown) => cleanText(v, 40).replace(/\s+/g, ' ').trim();

/** 줄의 페이지가 그 세부팀에 없으면 첫 페이지로 (옛 자료·다른 세부팀으로 옮긴 줄) */
function fixPage(teams: BudgetDoc['teams'], it: RequestItem): RequestItem {
  const pages = teams[it.subteam].pages;
  return pages.some((p) => p.id === it.page) ? it : { ...it, page: pages[0].id };
}

/** 저장된 JSON이나 백업 파일을 현재 형식으로 맞춘다 */
export function normalizeDoc(raw: unknown): BudgetDoc {
  const doc = emptyDoc();
  if (!raw || typeof raw !== 'object') return doc;
  const src = raw as Record<string, unknown>;
  doc.rev = typeof src.rev === 'number' && Number.isFinite(src.rev) ? Math.max(0, Math.floor(src.rev)) : 0;
  doc.updatedAt = typeof src.updatedAt === 'string' ? src.updatedAt : null;
  doc.writer = cleanText(src.writer, 60);
  doc.contact = cleanText(src.contact, 60);
  const teams = (src.teams && typeof src.teams === 'object' ? src.teams : {}) as Record<string, unknown>;
  for (const s of SUBTEAMS) doc.teams[s.id] = cleanTeam(teams[s.id]);
  const now = new Date().toISOString();
  const seen = new Set<string>();
  for (const it of Array.isArray(src.items) ? src.items : []) {
    const item = cleanItem(it, now);
    if (item && !seen.has(item.id) && doc.items.length < HARD_ITEM_LIMIT) {
      seen.add(item.id);
      doc.items.push(fixPage(doc.teams, item));
    }
  }
  return doc;
}

/** 받은 작업 목록을 형식 검사해 걸러 낸다 (서버 입구) */
export function cleanOps(raw: unknown, now: string): Op[] {
  if (!Array.isArray(raw)) return [];
  const out: Op[] = [];
  for (const r of raw.slice(0, 500)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    switch (o.t) {
      case 'add': {
        const item = cleanItem(o.item, now);
        if (item) out.push({ t: 'add', item, after: typeof o.after === 'string' ? o.after : null });
        break;
      }
      case 'patch':
        if (typeof o.id === 'string') out.push({ t: 'patch', id: o.id, patch: cleanPatch(o.patch) });
        break;
      case 'del':
        if (typeof o.id === 'string') out.push({ t: 'del', id: o.id });
        break;
      case 'team': {
        if (!isSubteamId(o.team) || !o.patch || typeof o.patch !== 'object') break;
        const p = o.patch as Record<string, unknown>;
        const patch: Extract<Op, { t: 'team' }>['patch'] = {};
        if ('writer' in p) patch.writer = cleanText(p.writer, 60);
        if ('contact' in p) patch.contact = cleanText(p.contact, 60);
        if ('memo' in p) patch.memo = cleanText(p.memo, TEXT_LIMIT.memo);
        if (p.status === 'draft' || p.status === 'submitted') patch.status = p.status;
        out.push({ t: 'team', team: o.team, patch });
        break;
      }
      case 'meta': {
        if (!o.patch || typeof o.patch !== 'object') break;
        const p = o.patch as Record<string, unknown>;
        const patch: Extract<Op, { t: 'meta' }>['patch'] = {};
        if ('writer' in p) patch.writer = cleanText(p.writer, 60);
        if ('contact' in p) patch.contact = cleanText(p.contact, 60);
        out.push({ t: 'meta', patch });
        break;
      }
      case 'import': {
        if (!isSubteamId(o.team) || !Array.isArray(o.items)) break;
        const team = o.team;
        const items = o.items
          .slice(0, HARD_ITEM_LIMIT)
          .map((x) => cleanItem(x && typeof x === 'object' ? { ...(x as object), subteam: team } : x, now))
          .filter((x): x is RequestItem => !!x);
        const page = typeof o.page === 'string' && PAGE_ID_RE.test(o.page) ? o.page : undefined;
        out.push({ t: 'import', team, items, mode: o.mode === 'replace' ? 'replace' : 'append', ...(page ? { page } : {}) });
        break;
      }
      case 'page': {
        if (!isSubteamId(o.team) || typeof o.id !== 'string' || !PAGE_ID_RE.test(o.id)) break;
        if (o.action !== 'add' && o.action !== 'rename' && o.action !== 'del') break;
        const name = cleanPageName(o.name);
        out.push({ t: 'page', team: o.team, action: o.action, id: o.id, ...(name ? { name } : {}) });
        break;
      }
    }
  }
  return out;
}

const touch = (teams: BudgetDoc['teams'], id: SubteamId, now: string) => {
  teams[id] = { ...teams[id], updatedAt: now };
};

/** 작업을 순서대로 적용한 새 문서 (원본은 바꾸지 않는다). rev는 서버가 올린다 */
export function applyOps(doc: BudgetDoc, ops: Op[], now: string): BudgetDoc {
  if (!ops.length) return doc;
  let items = doc.items;
  const teams = { ...doc.teams };
  let writer = doc.writer;
  let contact = doc.contact;
  for (const op of ops) {
    switch (op.t) {
      case 'add': {
        if (items.some((i) => i.id === op.item.id) || items.length >= HARD_ITEM_LIMIT) break;
        const it = fixPage(teams, op.item);
        const at = op.after ? items.findIndex((i) => i.id === op.after) : -1;
        items = at >= 0 ? [...items.slice(0, at + 1), it, ...items.slice(at + 1)] : [...items, it];
        touch(teams, op.item.subteam, now);
        break;
      }
      case 'patch': {
        const at = items.findIndex((i) => i.id === op.id);
        if (at < 0) break;
        const prev = items[at];
        const keys = Object.keys(op.patch) as ItemField[];
        if (!keys.some((k) => op.patch[k] !== prev[k])) break;
        const next = fixPage(teams, { ...prev, ...op.patch, updatedAt: now });
        items = [...items.slice(0, at), next, ...items.slice(at + 1)];
        touch(teams, prev.subteam, now);
        if (next.subteam !== prev.subteam) touch(teams, next.subteam, now);
        break;
      }
      case 'del': {
        const prev = items.find((i) => i.id === op.id);
        if (!prev) break;
        items = items.filter((i) => i.id !== op.id);
        touch(teams, prev.subteam, now);
        break;
      }
      case 'team': {
        const cur = teams[op.team];
        const next = { ...cur, ...op.patch, updatedAt: now };
        if (op.patch.status === 'submitted' && cur.status !== 'submitted') next.submittedAt = now;
        if (op.patch.status === 'draft') next.submittedAt = null;
        teams[op.team] = next;
        break;
      }
      case 'page': {
        const cur = teams[op.team];
        const has = cur.pages.some((p) => p.id === op.id);
        if (op.action === 'add') {
          if (has || cur.pages.length >= MAX_PAGES) break;
          teams[op.team] = { ...cur, pages: [...cur.pages, { id: op.id, name: op.name || `${cur.pages.length + 1}차 예산요청서` }], updatedAt: now };
        } else if (op.action === 'rename') {
          if (!has || !op.name) break;
          teams[op.team] = { ...cur, pages: cur.pages.map((p) => (p.id === op.id ? { ...p, name: op.name! } : p)), updatedAt: now };
        } else {
          // 마지막 페이지는 지우지 않는다. 페이지를 지우면 그 안의 줄도 지운다
          if (!has || cur.pages.length <= 1) break;
          teams[op.team] = { ...cur, pages: cur.pages.filter((p) => p.id !== op.id), updatedAt: now };
          items = items.filter((i) => !(i.subteam === op.team && i.page === op.id));
        }
        break;
      }
      case 'meta':
        if (op.patch.writer !== undefined) writer = op.patch.writer;
        if (op.patch.contact !== undefined) contact = op.patch.contact;
        break;
      case 'import': {
        const page = op.page && teams[op.team].pages.some((p) => p.id === op.page) ? op.page : undefined;
        const base =
          op.mode === 'replace' ? items.filter((i) => i.subteam !== op.team || (page !== undefined && i.page !== page)) : items;
        const ids = new Set(base.map((i) => i.id));
        const room = Math.max(0, HARD_ITEM_LIMIT - base.length);
        const fresh = op.items
          .filter((i) => !ids.has(i.id))
          .slice(0, room)
          .map((i) => fixPage(teams, { ...i, subteam: op.team, ...(page ? { page } : {}) }));
        items = [...base, ...fresh];
        touch(teams, op.team, now);
        break;
      }
    }
  }
  return { ...doc, writer, contact, teams, items };
}
