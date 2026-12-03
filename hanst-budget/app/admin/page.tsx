'use client';

import { ArrowLeft, Eye, FileDown, FileUp, Lock, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IncomeAllocationPanel } from '@/components/admin/IncomeAllocationPanel';
import { BudgetDashboard } from '@/components/BudgetDashboard';
import { ShareLinkBar } from '@/components/layout/ShareLinkBar';
import { AllocationDialog } from '@/components/modals/AllocationDialog';
import { IncomeFormDialog } from '@/components/modals/IncomeFormDialog';
import { ItemFormDialog } from '@/components/modals/ItemFormDialog';
import { PinModal } from '@/components/modals/PinModal';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ADMIN_SESSION_KEY, budgetStore, DEFAULT_SHARE_ID } from '@/lib/budgetStore';
import { teamSummaries } from '@/lib/calc';
import { stamp } from '@/lib/format';
import type { BudgetItem, IncomeItem, TeamId } from '@/lib/types';
import { useBudget } from '@/lib/useBudget';

type Confirm =
  | { kind: 'deleteItem'; item: BudgetItem }
  | { kind: 'deleteIncome'; income: IncomeItem }
  | { kind: 'reset' }
  | null;

function AdminConsole({ onLock }: { onLock: () => void }) {
  const toast = useToast();
  const onError = useCallback((msg: string) => toast(msg, 'error'), [toast]);
  const { doc, run } = useBudget(onError);

  const [itemDialog, setItemDialog] = useState<{ open: boolean; item: BudgetItem | null; team: TeamId | 'all' }>({ open: false, item: null, team: 'all' });
  const [incomeDialog, setIncomeDialog] = useState<{ open: boolean; income: IncomeItem | null }>({ open: false, income: null });
  const [allocOpen, setAllocOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!doc) {
    return <main className="mx-auto max-w-[1280px] px-4 py-10 text-sm text-ink-sub" aria-busy="true">불러오는 중…</main>;
  }

  const planned = Object.fromEntries(teamSummaries(doc).map((t) => [t.teamId, t.planned])) as Record<TeamId, number>;

  const saveItem = async (item: BudgetItem) => {
    const r = await run(() => budgetStore.saveItem(item));
    if (r) toast(`‘${item.name}’을(를) 저장했습니다`);
    return !!r;
  };

  const exportJson = async () => {
    const json = await run(() => budgetStore.exportJson());
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HanST_2027_backup_${stamp()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('JSON 백업 파일을 내려받았습니다');
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const r = await run(() => budgetStore.importJson(text));
    if (r) toast('백업 파일로 복원했습니다');
  };

  const runConfirm = async () => {
    if (!confirm) return;
    const c = confirm;
    setConfirm(null);
    if (c.kind === 'deleteItem') {
      const r = await run(() => budgetStore.deleteItem(c.item.id));
      if (r) toast(`‘${c.item.name}’을(를) 삭제했습니다`);
    } else if (c.kind === 'deleteIncome') {
      const r = await run(() => budgetStore.deleteIncome(c.income.id));
      if (r) toast(`‘${c.income.name}’을(를) 삭제했습니다`);
    } else {
      const r = await run(() => budgetStore.resetToSeed());
      if (r) toast('초기 데이터로 되돌렸습니다');
    }
  };

  return (
    <>
      <BudgetDashboard
        doc={doc}
        mode="admin"
        nav={
          <>
            <Link href="/" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> 처음으로</Link>
            <button type="button" className="btn-ghost min-h-[32px] px-2 text-xs" onClick={onLock}><Lock className="h-3.5 w-3.5" /> 잠금</button>
          </>
        }
        headerActions={
          <>
            <a href={`/s/${DEFAULT_SHARE_ID}`} target="_blank" rel="noreferrer" className="btn-secondary"><Eye className="h-4 w-4" /> <span>공개 뷰<span className="hidden sm:inline"> 미리보기</span></span></a>
            <button type="button" className="btn-secondary" onClick={exportJson} title="JSON 백업"><FileDown className="h-4 w-4" /> <span className="hidden sm:inline">백업</span></button>
            <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} title="JSON 복원"><FileUp className="h-4 w-4" /> <span className="hidden sm:inline">복원</span></button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className="btn-ghost" onClick={() => setConfirm({ kind: 'reset' })} title="초기 데이터로 리셋"><RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">리셋</span></button>
          </>
        }
        top={
          <ShareLinkBar
            doc={doc}
            onToast={toast}
            onCreate={(mode) => run(() => budgetStore.createShareLink(mode))}
          />
        }
        middle={
          <IncomeAllocationPanel
            doc={doc}
            onAddIncome={() => setIncomeDialog({ open: true, income: null })}
            onEditIncome={(income) => setIncomeDialog({ open: true, income })}
            onDeleteIncome={(income) => setConfirm({ kind: 'deleteIncome', income })}
            onEditAllocation={() => setAllocOpen(true)}
          />
        }
        onAdd={(team) => setItemDialog({ open: true, item: null, team })}
        onEdit={(item) => setItemDialog({ open: true, item, team: item.teamId })}
        onDelete={(item) => setConfirm({ kind: 'deleteItem', item })}
      />

      <ItemFormDialog
        open={itemDialog.open}
        item={itemDialog.item}
        defaultTeam={itemDialog.team}
        onSave={saveItem}
        onClose={() => setItemDialog((s) => ({ ...s, open: false }))}
      />
      <IncomeFormDialog
        open={incomeDialog.open}
        income={incomeDialog.income}
        onSave={async (income) => {
          const r = await run(() => budgetStore.saveIncome(income));
          if (r) toast(`‘${income.name}’을(를) 저장했습니다`);
          return !!r;
        }}
        onClose={() => setIncomeDialog((s) => ({ ...s, open: false }))}
      />
      <AllocationDialog
        open={allocOpen}
        allocations={doc.allocations}
        planned={planned}
        incomeTotal={doc.incomes.reduce((s, i) => s + i.amount, 0)}
        onSave={async (a) => {
          const r = await run(() => budgetStore.setAllocations(a));
          if (r) toast('팀별 배정 예산을 저장했습니다');
          return !!r;
        }}
        onClose={() => setAllocOpen(false)}
      />
      <ConfirmModal
        open={!!confirm}
        title={confirm?.kind === 'reset' ? '초기 데이터로 되돌릴까요?' : '삭제할까요?'}
        message={
          confirm?.kind === 'deleteItem'
            ? `‘${confirm.item.name}’을(를) 삭제할까요? 되돌릴 수 없습니다.`
            : confirm?.kind === 'deleteIncome'
              ? `‘${confirm.income.name}’을(를) 삭제할까요? 되돌릴 수 없습니다.`
              : '지금까지 입력한 모든 내용이 사라지고 예시 데이터 18건으로 바뀝니다. 먼저 JSON 백업을 받아 두세요.'
        }
        confirmLabel={confirm?.kind === 'reset' ? '초기화' : '삭제'}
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
            /* sessionStorage 사용 불가 시 이번 화면에서만 유지 */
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
