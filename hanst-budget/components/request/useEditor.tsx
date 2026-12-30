'use client';

import { nanoid } from 'nanoid';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmModal } from '@/components/ui/Modal';
import { isBlank } from '@/lib/request/calc';
import type { SubteamId } from '@/lib/request/constants';
import { blankItem } from '@/lib/request/model';
import type { BudgetDoc, ItemPatch, Op, RequestItem } from '@/lib/request/types';
import { ItemDialog } from './ItemDialog';
import type { TableRow } from './RequestTable';

/** 표 줄 고치기·추가·복제·삭제·자세히 창을 두 화면이 같이 쓴다 */
export function useEditor(
  doc: BudgetDoc | null,
  dispatch: (ops: Op | Op[]) => void,
  opts: { showSubteam: boolean; showAccounting: boolean; readOnly: boolean; rows: TableRow[] },
) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<RequestItem | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const onPatch = useCallback((id: string, patch: ItemPatch) => dispatch({ t: 'patch', id, patch }), [dispatch]);
  const onDelete = useCallback(
    (it: RequestItem) => {
      if (isBlank(it)) dispatch({ t: 'del', id: it.id });
      else setToDelete(it);
    },
    [dispatch],
  );
  const onDuplicate = useCallback(
    (it: RequestItem) => {
      const now = new Date().toISOString();
      const copy: RequestItem = { ...it, id: nanoid(12), createdAt: now, updatedAt: now, approved: null, fund: '', adjustReason: '' };
      dispatch({ t: 'add', item: copy, after: it.id });
      setHighlightId(copy.id);
    },
    [dispatch],
  );
  const onOpen = useCallback((it: RequestItem) => setOpenId(it.id), []);

  /** 빈 줄을 세부팀 끝에 넣고 첫 칸으로 */
  const add = useCallback(
    (team: SubteamId) => {
      const it = blankItem(team, nanoid(12), new Date().toISOString());
      const before = document.activeElement;
      dispatch({ t: 'add', item: it });
      let tries = 0;
      const focusNew = () => {
        const el = document.querySelector<HTMLElement>(`#row-${it.id} [data-col="program"]`);
        if (!el) {
          if (++tries < 10) requestAnimationFrame(focusNew);
          return;
        }
        // 그 사이 다른 칸을 눌렀으면 포커스를 빼앗지 않는다
        const now = document.activeElement;
        if (now !== before && now !== document.body && now !== null) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      };
      requestAnimationFrame(focusNew);
    },
    [dispatch],
  );

  const jump = useCallback((id: string) => setHighlightId(id), []);

  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => document.getElementById(`row-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    const clear = setTimeout(() => setHighlightId(null), 2400);
    return () => {
      clearTimeout(t);
      clearTimeout(clear);
    };
  }, [highlightId]);

  const openItem = openId ? doc?.items.find((i) => i.id === openId) ?? null : null;
  const openNo = openId ? opts.rows.find((r) => r.item.id === openId)?.no ?? '' : '';

  const dialogs = (
    <>
      <ItemDialog
        item={openItem}
        no={openNo}
        showSubteam={opts.showSubteam}
        showAccounting={opts.showAccounting}
        readOnly={opts.readOnly}
        onPatch={onPatch}
        onClose={() => setOpenId(null)}
      />
      <ConfirmModal
        open={!!toDelete}
        title="이 줄을 지울까요?"
        message={
          <>
            <b>{toDelete?.item.trim() || '(품목 없음)'}</b> 줄을 지웁니다. 함께 쓰는 공용 목록에서 바로 사라집니다.
          </>
        }
        confirmLabel="지우기"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) dispatch({ t: 'del', id: toDelete.id });
          setToDelete(null);
        }}
      />
    </>
  );

  return { onPatch, onDelete, onDuplicate, onOpen, add, jump, highlightId, dialogs };
}
