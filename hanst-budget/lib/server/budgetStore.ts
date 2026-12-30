import { promises as fs } from 'fs';
import path from 'path';
import { getStore } from '@netlify/blobs';
import { applyOps, cleanOps, emptyDoc, normalizeDoc } from '@/lib/request/model';
import type { BudgetDoc } from '@/lib/request/types';

/**
 * 공용 저장소: 배포(Netlify)에서는 Netlify Blobs 한 칸에 문서 전체를 JSON으로 둔다.
 * 고칠 때는 "읽기 → 작업 적용 → ETag가 같을 때만 쓰기"를 반복해 동시에 고쳐도 서로 덮어쓰지 않는다.
 * 내 컴퓨터(next dev)나 HANST_STORE=file일 때는 .data/budget.json 파일을 쓴다.
 */

const STORE_NAME = 'hanst-budget';
const KEY = 'request-2027';

interface Backend {
  read(): Promise<{ doc: BudgetDoc; etag: string | null }>;
  /** 다른 사람이 먼저 바꿨으면 false */
  write(doc: BudgetDoc, etag: string | null): Promise<boolean>;
}

function blobsBackend(): Backend {
  const store = getStore({ name: STORE_NAME, consistency: 'strong' });
  const listedEtag = async () => (await store.list({ prefix: KEY })).blobs.find((b) => b.key === KEY)?.etag ?? null;
  return {
    async read() {
      const r = await store.getWithMetadata(KEY, { type: 'json' });
      if (!r) return { doc: emptyDoc(), etag: null };
      if (r.etag) return { doc: normalizeDoc(r.data), etag: r.etag };
      // 로컬 Blobs 에뮬레이터(netlify dev)는 GET에 ETag를 주지 않는다.
      // 목록의 ETag를 앞뒤로 읽어, 그 사이 아무도 쓰지 않았을 때의 내용만 그 ETag와 짝지어 쓴다
      for (let i = 0; i < 5; i++) {
        const before = await listedEtag();
        const data = await store.get(KEY, { type: 'json' });
        if (before && data && before === (await listedEtag())) return { doc: normalizeDoc(data), etag: before };
      }
      // 짝을 못 맞추면 조건부 쓰기가 실패해 처음부터 다시 시도하게 된다
      return { doc: normalizeDoc(r.data), etag: 'unknown' };
    },
    async write(doc, etag) {
      // setJSON은 이 버전에서 조건(If-Match)을 서버로 넘기지 않아 set을 쓴다
      const body = JSON.stringify(doc);
      const res = etag ? await store.set(KEY, body, { onlyIfMatch: etag }) : await store.set(KEY, body, { onlyIfNew: true });
      if (!res.modified) return false;
      if (res.etag) return true;
      // ETag 없이 성공했다고만 오면 실제로 내 내용이 들어갔는지 다시 읽어 확인
      const check = (await store.get(KEY, { type: 'json' })) as Partial<BudgetDoc> | null;
      return !!check && check.rev === doc.rev && check.updatedAt === doc.updatedAt;
    },
  };
}

const FILE = path.join(process.cwd(), '.data', 'budget.json');

function fileBackend(): Backend {
  const read = async () => {
    try {
      const doc = normalizeDoc(JSON.parse(await fs.readFile(FILE, 'utf8')));
      return { doc, etag: `rev-${doc.rev}` };
    } catch {
      return { doc: emptyDoc(), etag: null };
    }
  };
  return {
    read,
    async write(doc, etag) {
      const cur = await read();
      if (cur.etag !== etag) return false;
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      const tmp = `${FILE}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(doc));
      await fs.rename(tmp, FILE);
      return true;
    },
  };
}

const fileMode = () => process.env.HANST_STORE === 'file' || process.env.NODE_ENV === 'development';
const backend = (): Backend => (fileMode() ? fileBackend() : blobsBackend());

/** 파일 저장소는 한 프로세스 안에서 차례로 처리 */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  if (!fileMode()) return fn();
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sameContent = (a: BudgetDoc, b: BudgetDoc) =>
  JSON.stringify([a.writer, a.contact, a.teams, a.items]) === JSON.stringify([b.writer, b.contact, b.teams, b.items]);

export class StoreConflictError extends Error {}

export async function readDoc(): Promise<BudgetDoc> {
  return (await backend().read()).doc;
}

async function commit(change: (cur: BudgetDoc, now: string) => BudgetDoc): Promise<BudgetDoc> {
  return serial(async () => {
    const b = backend();
    for (let attempt = 0; attempt < 8; attempt++) {
      const now = new Date().toISOString();
      const { doc, etag } = await b.read();
      const next = change(doc, now);
      if (sameContent(doc, next)) return doc;
      const saved: BudgetDoc = { ...next, schema: 1, rev: doc.rev + 1, updatedAt: now };
      if (await b.write(saved, etag)) return saved;
      await sleep(30 * (attempt + 1) + Math.random() * 80);
    }
    throw new StoreConflictError('다른 사람이 동시에 고치고 있어 저장하지 못했습니다. 잠시 뒤 다시 시도합니다.');
  });
}

/** 화면에서 보낸 작업 묶음을 적용 */
export function updateDoc(rawOps: unknown): Promise<BudgetDoc> {
  return commit((cur, now) => applyOps(cur, cleanOps(rawOps, now), now));
}

/** 백업 파일로 통째로 되돌리기 */
export function restoreDoc(raw: unknown): Promise<BudgetDoc> {
  const incoming = normalizeDoc(raw);
  return commit((cur) => ({ ...incoming, rev: cur.rev }));
}
