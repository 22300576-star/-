/**
 * 데이터 접근 계층.
 * UI는 반드시 `budgetStore`(BudgetStore 인터페이스)만 사용한다.
 * Supabase로 전환할 때는 같은 인터페이스를 구현한 SupabaseBudgetStore를 만들고
 * 파일 맨 아래의 교체 지점 한 줄만 바꾸면 된다. (스키마: README.md 참고)
 *
 * 메서드 ↔ Supabase 매핑
 *  load            → documents + incomes + allocations + budget_items select
 *  saveItem        → budget_items upsert, documents.version += 1
 *  deleteItem      → budget_items delete
 *  saveIncome      → incomes upsert / deleteIncome → incomes delete
 *  setAllocations  → allocations upsert
 *  createShareLink → share_links insert (snapshot은 jsonb)
 *  getByShareId    → share_links join (anon select 허용 RLS)
 *  subscribe       → supabase.channel().on('postgres_changes', ...)
 */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { customAlphabet } from 'nanoid';
import { normalizeHangKey } from './accounts';
import { createEmptyDocument } from './emptyDoc';
import type { BudgetDocument, BudgetItem, DocMeta, IncomeItem, ShareLink, TeamAllocation } from './types';

export interface BudgetStore {
  load(): Promise<BudgetDocument>;
  updateMeta(meta: Partial<Pick<DocMeta, 'title' | 'orgName' | 'fiscalYear'>>): Promise<BudgetDocument>;
  saveItem(item: BudgetItem): Promise<BudgetDocument>;
  saveItems(items: BudgetItem[]): Promise<BudgetDocument>;
  deleteItem(id: string): Promise<BudgetDocument>;
  saveIncome(income: IncomeItem): Promise<BudgetDocument>;
  deleteIncome(id: string): Promise<BudgetDocument>;
  setAllocations(a: TeamAllocation[]): Promise<BudgetDocument>;
  createShareLink(mode: 'live' | 'snapshot'): Promise<ShareLink>;
  getByShareId(shareId: string): Promise<BudgetDocument | null>;
  resetAll(): Promise<BudgetDocument>;
  exportJson(): Promise<string>;
  importJson(json: string): Promise<BudgetDocument>;
  subscribe(cb: (doc: BudgetDocument) => void): () => void;
}

export const DEFAULT_SHARE_ID = 'hanst-2027';
export const STORAGE_KEY = 'hanst-budget:v2:doc';
/** 예전 버전(더미 데이터가 들어 있던 저장소). 로드 시 지운다 */
const LEGACY_KEYS = ['hanst-budget:v1:doc'];

export class StoreError extends Error {
  constructor(
    message: string,
    public code: 'quota' | 'parse' | 'invalid',
  ) {
    super(message);
  }
}

const shareIdGen = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 10);
export const newId = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 12);

function isDocument(v: unknown): v is BudgetDocument {
  if (!v || typeof v !== 'object') return false;
  const d = v as Partial<BudgetDocument>;
  return (
    !!d.meta &&
    typeof d.meta.version === 'number' &&
    Array.isArray(d.incomes) &&
    Array.isArray(d.allocations) &&
    Array.isArray(d.items) &&
    Array.isArray(d.shareLinks)
  );
}

/** 예전 계정 키(관/항)를 새 키(장/항)로 바꾼다 */
function migrate(doc: BudgetDocument): BudgetDocument {
  if (doc.items.every((i) => normalizeHangKey(i.hang) === i.hang)) return doc;
  return { ...doc, items: doc.items.map((i) => ({ ...i, hang: normalizeHangKey(i.hang) })) };
}

/** 공유용으로 문서를 가볍게: 이미지 dataUrl 제거, 스냅샷 제거 */
export function stripForShare(doc: BudgetDocument): BudgetDocument {
  return {
    ...doc,
    items: doc.items.map((i) =>
      i.receipt?.kind === 'image' ? { ...i, receipt: { ...i.receipt, dataUrl: undefined } } : i,
    ),
    shareLinks: [],
  };
}

export function encodeShareHash(doc: BudgetDocument): string {
  return compressToEncodedURIComponent(JSON.stringify(stripForShare(doc)));
}

export function decodeShareHash(hash: string): BudgetDocument | null {
  try {
    const raw = decompressFromEncodedURIComponent(hash);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDocument(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

class LocalStorageBudgetStore implements BudgetStore {
  private listeners = new Set<(doc: BudgetDocument) => void>();
  private storageHandler: ((e: StorageEvent) => void) | null = null;

  private read(): BudgetDocument {
    if (typeof window === 'undefined') return createEmptyDocument();
    LEGACY_KEYS.forEach((k) => window.localStorage.removeItem(k));
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const empty = createEmptyDocument();
      this.write(empty);
      return empty;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isDocument(parsed)) throw new Error('invalid');
      return migrate(parsed);
    } catch {
      const empty = createEmptyDocument();
      this.write(empty);
      throw new StoreError('저장된 데이터를 읽지 못해 빈 문서로 다시 시작합니다.', 'parse');
    }
  }

  private write(doc: BudgetDocument) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch (e) {
      if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
        throw new StoreError(
          '저장 공간이 부족합니다. 영수증 이미지를 URL로 바꾸거나 일부를 삭제하세요.',
          'quota',
        );
      }
      throw e;
    }
  }

  private commit(mutator: (doc: BudgetDocument) => BudgetDocument): BudgetDocument {
    const current = this.safeRead();
    const next = mutator(structuredClone(current));
    next.meta = { ...next.meta, version: current.meta.version + 1, updatedAt: new Date().toISOString() };
    this.write(next); // 실패 시 예외 → 이전 상태 유지
    this.emit(next);
    return next;
  }

  private safeRead(): BudgetDocument {
    try {
      return this.read();
    } catch {
      return this.read();
    }
  }

  private emit(doc: BudgetDocument) {
    this.listeners.forEach((cb) => cb(doc));
  }

  async load() {
    return this.read();
  }

  async updateMeta(meta: Partial<Pick<DocMeta, 'title' | 'orgName' | 'fiscalYear'>>) {
    return this.commit((doc) => ({ ...doc, meta: { ...doc.meta, ...meta } }));
  }

  async saveItem(item: BudgetItem) {
    return this.saveItems([item]);
  }

  async saveItems(items: BudgetItem[]) {
    const now = new Date().toISOString();
    return this.commit((doc) => {
      for (const item of items) {
        const normalized: BudgetItem = { ...item, budgetAmount: item.unitPrice * item.quantity, updatedAt: now };
        const idx = doc.items.findIndex((i) => i.id === item.id);
        if (idx >= 0) doc.items[idx] = normalized;
        else doc.items.push(normalized);
      }
      return doc;
    });
  }

  async deleteItem(id: string) {
    return this.commit((doc) => ({ ...doc, items: doc.items.filter((i) => i.id !== id) }));
  }

  async saveIncome(income: IncomeItem) {
    return this.commit((doc) => {
      const idx = doc.incomes.findIndex((i) => i.id === income.id);
      if (idx >= 0) doc.incomes[idx] = income;
      else doc.incomes.push(income);
      return doc;
    });
  }

  async deleteIncome(id: string) {
    return this.commit((doc) => ({ ...doc, incomes: doc.incomes.filter((i) => i.id !== id) }));
  }

  async setAllocations(a: TeamAllocation[]) {
    return this.commit((doc) => ({ ...doc, allocations: a.map((x) => ({ ...x })) }));
  }

  async createShareLink(mode: 'live' | 'snapshot') {
    let link: ShareLink | null = null;
    this.commit((doc) => {
      const existing = new Set(doc.shareLinks.map((s) => s.shareId));
      let shareId = shareIdGen();
      while (existing.has(shareId)) shareId = shareIdGen();
      link = {
        shareId,
        createdAt: new Date().toISOString(),
        mode,
        snapshot: mode === 'snapshot' ? { ...structuredClone(doc), shareLinks: [] } : undefined,
      };
      doc.shareLinks.push(link);
      return doc;
    });
    if (!link) throw new StoreError('공유 링크를 만들지 못했습니다.', 'invalid');
    return link;
  }

  async getByShareId(shareId: string) {
    const doc = this.read();
    if (shareId === DEFAULT_SHARE_ID) return doc;
    const link = doc.shareLinks.find((s) => s.shareId === shareId);
    if (!link) return null;
    if (link.mode === 'snapshot' && link.snapshot) return link.snapshot;
    return doc;
  }

  async resetAll() {
    const current = this.safeRead();
    const empty = createEmptyDocument();
    empty.meta = { ...empty.meta, title: current.meta.title, orgName: current.meta.orgName, fiscalYear: current.meta.fiscalYear, version: current.meta.version + 1 };
    this.write(empty);
    this.emit(empty);
    return empty;
  }

  async exportJson() {
    return JSON.stringify(this.read(), null, 2);
  }

  async importJson(json: string) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new StoreError('JSON 형식이 올바르지 않습니다.', 'invalid');
    }
    if (!isDocument(parsed)) throw new StoreError('예결산 백업 파일이 아닙니다.', 'invalid');
    const current = this.safeRead();
    const next: BudgetDocument = {
      ...parsed,
      meta: { ...parsed.meta, version: current.meta.version + 1, updatedAt: new Date().toISOString() },
    };
    this.write(next);
    this.emit(next);
    return next;
  }

  subscribe(cb: (doc: BudgetDocument) => void) {
    this.listeners.add(cb);
    if (typeof window !== 'undefined' && !this.storageHandler) {
      this.storageHandler = (e: StorageEvent) => {
        if (e.key !== STORAGE_KEY || !e.newValue) return;
        try {
          const parsed: unknown = JSON.parse(e.newValue);
          if (isDocument(parsed)) this.emit(parsed);
        } catch {
          /* 다른 탭의 손상된 값은 무시 */
        }
      };
      window.addEventListener('storage', this.storageHandler);
    }
    return () => {
      this.listeners.delete(cb);
      if (this.listeners.size === 0 && this.storageHandler) {
        window.removeEventListener('storage', this.storageHandler);
        this.storageHandler = null;
      }
    };
  }
}

// ── 교체 지점: Supabase 전환 시 이 한 줄만 바꾼다 ──
export const budgetStore: BudgetStore = new LocalStorageBudgetStore();
