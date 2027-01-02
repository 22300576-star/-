'use client';

import { FilePlus2, FileText, PencilLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { amountOf, isBlank } from '@/lib/request/calc';
import { cleanPageName, MAX_PAGES } from '@/lib/request/model';
import { num } from '@/lib/format';
import type { BudgetPage, RequestItem } from '@/lib/request/types';

interface Props {
  pages: BudgetPage[];
  /** 그 세부팀의 모든 줄 (페이지별 건수·금액 표시용) */
  items: RequestItem[];
  active: string;
  readOnly: boolean;
  onSelect: (id: string) => void;
  onAdd: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

/** 세부팀이 스스로 만드는 예산요청서 페이지 탭 (1차 예산요청서, 2차 …) */
export function PageTabs({ pages, items, active, readOnly, onSelect, onAdd, onRename, onDelete }: Props) {
  const [edit, setEdit] = useState<{ mode: 'add' | 'rename'; id?: string; name: string } | null>(null);
  const [askDel, setAskDel] = useState<BudgetPage | null>(null);

  const stats = (id: string) => {
    const its = items.filter((i) => i.page === id && !isBlank(i));
    return { count: its.length, sum: its.reduce((a, i) => a + (amountOf(i) ?? 0), 0) };
  };
  const cur = pages.find((p) => p.id === active) ?? pages[0];
  const nextName = () => {
    let n = pages.length + 1;
    while (pages.some((p) => p.name === `${n}차 예산요청서`)) n += 1;
    return `${n}차 예산요청서`;
  };
  const name = edit ? cleanPageName(edit.name) : '';
  const save = () => {
    if (!edit || !name) return;
    if (edit.mode === 'add') onAdd(name);
    else if (edit.id) onRename(edit.id, name);
    setEdit(null);
  };
  const delCount = askDel ? stats(askDel.id).count : 0;

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="예산요청서 페이지" className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {pages.map((p) => {
              const on = p.id === cur.id;
              const s = stats(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => onSelect(p.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition ${
                    on ? 'border-brand bg-brand text-brand-100 shadow-card' : 'border-line bg-white text-ink-sub hover:border-petal-300 hover:text-ink'
                  }`}
                >
                  <FileText className="h-4 w-4" aria-hidden />
                  {p.name}
                  <span className={`rounded-full px-1.5 text-xs tabular-nums ${on ? 'bg-white/15' : 'bg-slate-100'}`}>{s.count}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-petal-300 bg-petal-50 px-3.5 py-1.5 text-sm font-semibold text-petal-600 transition hover:bg-petal-100 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={readOnly || pages.length >= MAX_PAGES}
              onClick={() => setEdit({ mode: 'add', name: nextName() })}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden /> 새 페이지
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-sm text-ink-sub">
              이 페이지 {stats(cur.id).count}건 · <b className="tabular-nums text-ink">{num(stats(cur.id).sum)}원</b>
            </span>
            <button type="button" className="btn-ghost min-h-[36px] px-2.5" disabled={readOnly} onClick={() => setEdit({ mode: 'rename', id: cur.id, name: cur.name })}>
              <PencilLine className="h-4 w-4" /> 이름 바꾸기
            </button>
            <button
              type="button"
              className="btn-ghost min-h-[36px] px-2.5 enabled:hover:bg-red-50 enabled:hover:text-over"
              disabled={readOnly || pages.length <= 1}
              title={pages.length <= 1 ? '페이지가 하나뿐이라 지울 수 없습니다' : undefined}
              onClick={() => setAskDel(cur)}
            >
              <Trash2 className="h-4 w-4" /> 페이지 삭제
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={edit !== null}
        onClose={() => setEdit(null)}
        size="sm"
        title={edit?.mode === 'add' ? '새 페이지 만들기' : '페이지 이름 바꾸기'}
        subtitle={edit?.mode === 'add' ? '페이지마다 요청 항목을 따로 적습니다. 예: 1차 예산요청서, 추가 요청' : undefined}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEdit(null)}>
              취소
            </button>
            <button type="button" className="btn-primary" disabled={!name} onClick={save}>
              {edit?.mode === 'add' ? '만들기' : '바꾸기'}
            </button>
          </>
        }
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          페이지 이름
          <input
            className="input"
            data-autofocus
            maxLength={40}
            value={edit?.name ?? ''}
            onChange={(e) => setEdit((x) => (x ? { ...x, name: e.target.value } : x))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                save();
              }
            }}
          />
        </label>
      </Modal>

      <ConfirmModal
        open={askDel !== null}
        title="이 페이지를 지울까요?"
        message={
          <>
            <b>{askDel?.name}</b> 페이지{delCount ? <> 와 그 안의 <b>{delCount}개</b> 줄</> : ''}을 지웁니다. 함께 쓰는 공용 목록에서 바로 사라집니다.
          </>
        }
        confirmLabel="페이지 지우기"
        danger
        onCancel={() => setAskDel(null)}
        onConfirm={() => {
          if (askDel) onDelete(askDel.id);
          setAskDel(null);
        }}
      />
    </>
  );
}
