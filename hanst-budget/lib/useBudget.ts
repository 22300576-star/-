'use client';

import { useCallback, useEffect, useState } from 'react';
import { budgetStore, StoreError } from './budgetStore';
import type { BudgetDocument } from './types';

/** 관리자용: 현재 문서를 로드·구독 */
export function useBudget(onError?: (msg: string) => void) {
  const [doc, setDoc] = useState<BudgetDocument | null>(null);

  useEffect(() => {
    let alive = true;
    budgetStore
      .load()
      .then((d) => alive && setDoc(d))
      .catch(async (e) => {
        if (e instanceof StoreError) onError?.(e.message);
        const d = await budgetStore.load();
        if (alive) setDoc(d);
      });
    const unsub = budgetStore.subscribe((d) => alive && setDoc(d));
    return () => {
      alive = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** store 호출을 감싸 오류를 토스트로 돌린다 */
  const run = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      try {
        return await fn();
      } catch (e) {
        onError?.(e instanceof Error ? e.message : '알 수 없는 오류가 발생했습니다.');
        return null;
      }
    },
    [onError],
  );

  return { doc, run };
}
