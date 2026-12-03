'use client';

import { ArrowLeft, Download, Eye, FileDown, FileUp, Lock, Trash } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Workspace } from '@/components/admin/Workspace';
import type { Actions } from '@/components/admin/steps/types';
import { ItemFormDialog } from '@/components/modals/ItemFormDialog';
import { PinModal } from '@/components/modals/PinModal';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ADMIN_SESSION_KEY, budgetStore, DEFAULT_SHARE_ID } from '@/lib/budgetStore';
import { downloadCsv } from '@/lib/csv';
import { dateTime, stamp } from '@/lib/format';
import type { BudgetItem } from '@/lib/types';
import { useBudget } from '@/lib/useBudget';

type Confirm = { kind: 'deleteItem'; item: BudgetItem } | { kind: 'reset' } | null;

function AdminConsole({ onLock }: { onLock: () => void }) {
  const toast = useToast();
  const onError = useCallback((msg: string) => toast(msg, 'error'), [toast]);
  const { doc, run } = useBudget(onError);
  const [detail, setDetail] = useState<BudgetItem | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const act: Actions = useMemo(
    () => ({
      updateMeta: async (m) => !!(await run(() => budgetStore.updateMeta(m))),
      saveItem: async (item) => !!(await run(() => budgetStore.saveItem(item))),
      saveItems: async (items) => !!(await run(() => budgetStore.saveItems(items))),
      deleteItem: async (item) => {
        const ok = !!(await run(() => budgetStore.deleteItem(item.id)));
        if (ok && item.name) toast(`‘${item.name}’을(를) 삭제했습니다`);
        return ok;
      },
      saveIncome: async (income) => !!(await run(() => budgetStore.saveIncome(income))),
      deleteIncome: async (income) => !!(await run(() => budgetStore.deleteIncome(income.id))),
      setAllocations: async (a) => !!(await run(() => budgetStore.setAllocations(a))),
      createShareLink: (mode) => run(() => budgetStore.createShareLink(mode)),
      openDetail: (item) => setDetail(item),
      confirmDelete: (item) => setConfirm({ kind: 'deleteItem', item }),
      toast,
    }),
    [run, toast],
  );

  if (!doc) {
    return <main className="mx-auto max-w-[1280px] px-4 py-10 text-sm text-ink-sub" aria-busy="true">불러오는 중…</main>;
  }

  const exportJson = async () => {
    const json = await run(() => budgetStore.exportJson());
    if (!json) return;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `HanST_2027_backup_${stamp()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('JSON 백업 파일을 내려받았습니다');
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    const r = await run(async () => budgetStore.importJson(await file.text()));
    if (r) toast('백업 파일로 복원했습니다');
  };

  const header = (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-sm">
        <Link href="/" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> 처음으로</Link>
        <button type="button" className="btn-ghost min-h-[32px] px-2 text-xs" onClick={onLock}><Lock className="h-3.5 w-3.5" /> 잠금</button>
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-bold tracking-wide text-brand">예결산 작성 · 관리자</p>
          <h1 className="text-xl font-bold leading-tight text-ink sm:text-2xl">{doc.meta.title}</h1>
          <p className="num mt-1 text-xs text-ink-sub">
            {doc.meta.orgName} · v{doc.meta.version} · <span className="font-semibold text-emerald-700">자동 저장됨</span> {dateTime(doc.meta.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/s/${DEFAULT_SHARE_ID}`} target="_blank" rel="noreferrer" className="btn-secondary"><Eye className="h-4 w-4" /> 공개 뷰</a>
          <button type="button" className="btn-secondary" onClick={() => downloadCsv(doc.items, 'all')} disabled={!doc.items.length}><Download className="h-4 w-4" /> CSV</button>
          <button type="button" className="btn-secondary" onClick={exportJson} title="JSON 백업"><FileDown className="h-4 w-4" /> 백업</button>
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} title="JSON 복원"><FileUp className="h-4 w-4" /> 복원</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn-ghost hover:text-over" onClick={() => setConfirm({ kind: 'reset' })}><Trash className="h-4 w-4" /> 전체 비우기</button>
        </div>
      </div>
    </header>
  );

  const runConfirm = async () => {
    if (!confirm) return;
    const c = confirm;
    setConfirm(null);
    if (c.kind === 'deleteItem') await act.deleteItem(c.item);
    else if (await run(() => budgetStore.resetAll())) toast('모든 입력을 비웠습니다');
  };

  return (
    <>
      <Workspace doc={doc} act={act} header={header} />
      <ItemFormDialog
        open={!!detail}
        item={detail}
        defaultTeam={detail?.teamId ?? 'all'}
        onSave={async (item) => {
          const ok = await act.saveItem(item);
          if (ok) toast(`‘${item.name}’을(를) 저장했습니다`);
          return ok;
        }}
        onClose={() => setDetail(null)}
      />
      <ConfirmModal
        open={!!confirm}
        title={confirm?.kind === 'reset' ? '모든 입력을 비울까요?' : '항목을 삭제할까요?'}
        message={
          confirm?.kind === 'deleteItem'
            ? `‘${confirm.item.name || '이름 없는 항목'}’을(를) 삭제합니다. 되돌릴 수 없습니다.`
            : '수입·배정·항목·영수증이 모두 지워집니다(문서 제목과 기구 이름은 유지). 먼저 JSON 백업을 받아 두세요.'
        }
        confirmLabel={confirm?.kind === 'reset' ? '전체 비우기' : '삭제'}
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => void runConfirm()}
      />
    </>
  );
}

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setAuthed(window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'ok');
    } catch {
      setAuthed(false);
    }
  }, []);

  if (authed === null) return null;
  if (!authed)
    return (
      <PinModal
        onSuccess={() => {
          try {
            window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'ok');
          } catch {
            /* 이번 화면에서만 유지 */
          }
          setAuthed(true);
        }}
      />
    );
  return (
    <AdminConsole
      onLock={() => {
        try {
          window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
        } catch {
          /* noop */
        }
        setAuthed(false);
      }}
    />
  );
}
