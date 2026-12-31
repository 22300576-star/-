'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyOps, normalizeDoc } from './model';
import type { BudgetDoc, Op } from './types';

/**
 * 공용 저장소 동기화.
 * - 고친 내용은 작업(Op)으로 쌓아 곧바로 화면에 반영하고, 잠깐 뒤 묶어서 서버로 보낸다.
 * - 서버가 돌려준 최신 문서 위에 아직 못 보낸 작업을 다시 얹어 보여 준다.
 * - 보내기 전 작업은 이 브라우저에 남겨 두어 새로고침·연결 끊김에도 사라지지 않는다.
 * - 다른 사람이 고친 내용은 몇 초마다 확인해 가져온다.
 */

export type SyncStatus = 'loading' | 'saved' | 'saving' | 'offline';

const API = '/api/budget';
const PENDING_KEY = 'hanst-budget:pending:v1';
const CACHE_KEY = 'hanst-budget:doc-cache:v1';
const FLUSH_DELAY = 450;
const POLL_MS = 8000;

function readLocal<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 공간이 없거나 막힘: 무시 */
  }
}

async function call(method: 'GET' | 'POST', body?: unknown, query = ''): Promise<{ doc?: unknown; unchanged?: boolean; error?: string }> {
  const res = await fetch(`${API}${query}`, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { doc?: unknown; unchanged?: boolean; error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error || `서버 오류 (${res.status})`), { status: res.status });
  return data;
}

export function useBudget(opts: { onDenied?: () => void } = {}) {
  const onDenied = useRef(opts.onDenied);
  onDenied.current = opts.onDenied;
  const [server, setServer] = useState<BudgetDoc | null>(null);
  const [pending, setPending] = useState<Op[]>([]);
  const [status, setStatus] = useState<SyncStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  const serverRef = useRef<BudgetDoc | null>(null);
  const pendingRef = useRef<Op[]>([]);
  const inflight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failures = useRef(0);

  /** 처음 화면은 이 브라우저 캐시로 그린다. 서버에서 첫 응답이 오면 버전과 상관없이 받는다 */
  const fromCache = useRef(false);

  const acceptServer = useCallback((raw: unknown) => {
    const doc = normalizeDoc(raw);
    // 늦게 도착한 옛 응답은 버린다
    if (!fromCache.current && serverRef.current && doc.rev < serverRef.current.rev) return;
    fromCache.current = false;
    serverRef.current = doc;
    setServer(doc);
    setSyncedAt(Date.now());
    writeLocal(CACHE_KEY, doc);
  }, []);

  const setQueue = useCallback((ops: Op[]) => {
    pendingRef.current = ops;
    setPending(ops);
    writeLocal(PENDING_KEY, ops.length ? ops : null);
  }, []);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inflight.current || !pendingRef.current.length) return;
    const batch = pendingRef.current;
    inflight.current = true;
    setStatus('saving');
    try {
      const res = await call('POST', { ops: batch });
      acceptServer(res.doc);
      setQueue(pendingRef.current.slice(batch.length));
      failures.current = 0;
      setError(null);
      setStatus(pendingRef.current.length ? 'saving' : 'saved');
    } catch (e) {
      if ((e as { status?: number }).status === 403) {
        // 권한이 없는 작업은 다시 보내도 소용없다: 버리고 서버 내용으로 되돌린다
        setQueue(pendingRef.current.slice(batch.length));
        failures.current = 0;
        setError(e instanceof Error ? e.message : '권한이 없습니다');
        setStatus(pendingRef.current.length ? 'saving' : 'saved');
        onDenied.current?.();
      } else {
        failures.current += 1;
        setError(e instanceof Error ? e.message : '저장하지 못했습니다');
        setStatus('offline');
      }
    } finally {
      inflight.current = false;
    }
    if (pendingRef.current.length) {
      const wait = failures.current ? Math.min(30000, 1500 * 2 ** (failures.current - 1)) : FLUSH_DELAY;
      timer.current = setTimeout(() => void flush(), wait);
    }
  }, [acceptServer, setQueue]);

  /** 고친 내용 보내기 (화면에는 바로 반영) */
  const dispatch = useCallback(
    (ops: Op | Op[]) => {
      const list = Array.isArray(ops) ? ops : [ops];
      if (!list.length) return;
      setQueue([...pendingRef.current, ...list]);
      setStatus('saving');
      if (!inflight.current && !failures.current) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), FLUSH_DELAY);
      }
    },
    [flush, setQueue],
  );

  const refresh = useCallback(async () => {
    if (inflight.current || pendingRef.current.length) return;
    try {
      const rev = serverRef.current?.rev;
      const res = await call('GET', undefined, rev !== undefined ? `?rev=${rev}` : '');
      if (!res.unchanged) acceptServer(res.doc);
      else setSyncedAt(Date.now());
      setError(null);
      if (!pendingRef.current.length && !inflight.current) setStatus('saved');
    } catch (e) {
      setError(e instanceof Error ? e.message : '서버에 연결하지 못했습니다');
      setStatus('offline');
    }
  }, [acceptServer]);

  /** 백업 파일로 서버 문서 전체를 바꾼다 */
  const restore = useCallback(
    async (raw: unknown) => {
      await flush();
      const res = await call('POST', { restore: raw });
      fromCache.current = true;
      acceptServer(res.doc);
    },
    [acceptServer, flush],
  );

  // 처음 열 때: 이 브라우저에 남은 캐시·못 보낸 작업부터 보여 주고 서버에서 최신본을 받는다
  useEffect(() => {
    const cached = readLocal<unknown>(CACHE_KEY);
    if (cached) {
      const doc = normalizeDoc(cached);
      serverRef.current = doc;
      fromCache.current = true;
      setServer(doc);
    }
    const left = readLocal<Op[]>(PENDING_KEY);
    if (Array.isArray(left) && left.length) setQueue(left);
    (async () => {
      try {
        const res = await call('GET');
        acceptServer(res.doc);
        if (!inflight.current) setStatus(pendingRef.current.length ? 'saving' : 'saved');
        if (pendingRef.current.length) void flush();
      } catch (e) {
        setError(e instanceof Error ? e.message : '서버에 연결하지 못했습니다');
        setStatus('offline');
        if (!serverRef.current) {
          const empty = normalizeDoc(null);
          serverRef.current = empty;
          setServer(empty);
        }
      }
    })();
  }, [acceptServer, flush, setQueue]);

  // 다른 사람이 고친 내용 가져오기
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const id = setInterval(tick, POLL_MS);
    const onFocus = () => {
      if (failures.current && pendingRef.current.length) void flush();
      else tick();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [flush, refresh]);

  // 닫을 때 못 보낸 작업이 있으면 마지막으로 보내고, 경고
  useEffect(() => {
    const onHide = () => {
      if (!pendingRef.current.length || inflight.current) return;
      try {
        void fetch(API, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ops: pendingRef.current }),
        });
      } catch {
        /* 다음에 열 때 다시 보낸다 */
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!pendingRef.current.length) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  const doc = useMemo(() => (server ? applyOps(server, pending, new Date().toISOString()) : null), [server, pending]);

  return { doc, status, error, syncedAt, pendingCount: pending.length, dispatch, refresh, restore, flush };
}
