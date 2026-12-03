'use client';

import { Check, Copy, FileDown, FileUp, Trash } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ItemFormDialog } from '@/components/modals/ItemFormDialog';
import { FundSummaryTable } from '@/components/summary/FundSummaryTable';
import { AuditPanel } from '@/components/summary/AuditPanel';
import { TeamTotalTable } from '@/components/table/TeamTotalTable';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { accountKey, EXPENSE_ACCOUNTS, getAccount } from '@/lib/accounts';
import { basisTotal } from '@/lib/basis';
import { budgetStore, DEFAULT_SHARE_ID, encodeShareHash } from '@/lib/budgetStore';
import { auditDocument, suggestStatus, teamSummaries } from '@/lib/calc';
import { downloadCsv } from '@/lib/csv';
import { stamp } from '@/lib/format';
import { blankIncome, blankItem } from '@/lib/items';
import { TEAMS } from '@/lib/teams';
import { INCOME_GWANS, type BudgetDocument, type BudgetItem, type IncomeGwan, type IncomeItem, type SheetStage, type TeamId } from '@/lib/types';
import { useBudget } from '@/lib/useBudget';
import { AccountFinder } from './AccountFinder';
import { LedgerSection, type RowPatch, type SheetRow } from './LedgerSection';

const STAGES: { id: SheetStage; hint: string }[] = [
  { id: '예산안', hint: '편성 금액을 적습니다.' },
  { id: '추가경정안', hint: '바뀐 금액만 적습니다. 비워 두면 예산안 금액을 그대로 씁니다.' },
  { id: '결산안', hint: '실제로 쓴 금액을 적고, 비고의 증빙 버튼으로 영수증을 붙입니다.' },
];

/* ───────── 지출 항 선택지 ───────── */
const EXPENSE_JANGS = Array.from(new Set(EXPENSE_ACCOUNTS.map((a) => a.jang)));
function expenseHangOptions(jang: string) {
  const groups = new Map<string, { value: string; label: string }[]>();
  for (const a of EXPENSE_ACCOUNTS) {
    if (jang && a.jang !== jang) continue;
    const label = jang ? a.gwan : `${a.jang} › ${a.gwan}`;
    const list = groups.get(label) ?? [];
    list.push({ value: accountKey(a), label: a.hang });
    groups.set(label, list);
  }
  return Array.from(groups, ([label, options]) => ({ label, options }));
}

/* ───────── 단계별 금액 읽기/쓰기 ───────── */
function itemAmount(it: BudgetItem, stage: SheetStage): { amount: number | null; fallback: number | null } {
  if (stage === '예산안') return { amount: it.budgetAmount || null, fallback: null };
  if (stage === '추가경정안') return { amount: it.revisedAmount, fallback: it.budgetAmount || null };
  return { amount: it.actualAmount, fallback: null };
}

function withItemAmount(it: BudgetItem, stage: SheetStage, v: number | null): BudgetItem {
  if (stage === '예산안') return { ...it, unitPrice: v ?? 0, quantity: 1 };
  if (stage === '추가경정안') return { ...it, revisedAmount: v === null || v === it.budgetAmount ? null : v };
  return {
    ...it,
    actualAmount: v,
    status: suggestStatus(it.status, v, !!it.receipt),
    executedAt: v !== null && !it.executedAt ? new Date().toISOString().slice(0, 10) : it.executedAt,
  };
}

function incomeAmount(i: IncomeItem, stage: SheetStage): { amount: number | null; fallback: number | null } {
  if (stage === '예산안') return { amount: i.amount || null, fallback: null };
  if (stage === '추가경정안') return { amount: i.revisedAmount ?? null, fallback: i.amount || null };
  return { amount: i.actualAmount, fallback: null };
}

function withIncomeAmount(i: IncomeItem, stage: SheetStage, v: number | null): IncomeItem {
  if (stage === '예산안') return { ...i, amount: v ?? 0 };
  if (stage === '추가경정안') return { ...i, revisedAmount: v === null || v === i.amount ? null : v };
  return { ...i, actualAmount: v };
}

/** 산출근거를 고치면, 금액이 비었거나 예전 산출근거 합계와 같을 때 새 합계로 금액도 채운다 */
function autoAmount(prevBasis: string, nextBasis: string, current: number | null): number | null | undefined {
  const next = basisTotal(nextBasis);
  if (next <= 0) return undefined;
  if (current === null || current === 0 || current === basisTotal(prevBasis)) return next;
  return undefined;
}

const incomeTeam = (i: IncomeItem): TeamId => i.teamId ?? 'hq';

type Tab = TeamId | 'total';

export function SheetEditor({ modeSwitch }: { modeSwitch: ReactNode }) {
  const toast = useToast();
  const onError = useCallback((msg: string) => toast(msg, 'error'), [toast]);
  const { doc, run } = useBudget(onError);
  const [stage, setStage] = useState<SheetStage>('예산안');
  const [tab, setTab] = useState<Tab>('hq');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BudgetItem | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'item'; item: BudgetItem } | { kind: 'income'; income: IncomeItem } | { kind: 'reset' } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // 단계·팀 탭을 URL에 남겨 새로고침해도 유지
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const st = p.get('stage');
    if (STAGES.some((s) => s.id === st)) setStage(st as SheetStage);
    const t = p.get('team');
    if (t === 'total' || TEAMS.some((x) => x.id === t)) setTab(t as Tab);
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.set('stage', stage);
    p.set('team', tab);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${p.toString()}`);
  }, [stage, tab]);

  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => document.getElementById(`row-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    const clear = setTimeout(() => setHighlightId(null), 2500);
    return () => {
      clearTimeout(t);
      clearTimeout(clear);
    };
  }, [highlightId]);

  const focusLater = (selector: string) =>
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(selector);
      el?.focus();
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

  if (!doc) return <main className="mx-auto max-w-[1400px] px-4 py-10 text-sm text-ink-sub" aria-busy="true">불러오는 중…</main>;

  const save = (item: BudgetItem) => run(() => budgetStore.saveItem(item));
  const saveAll = (items: BudgetItem[]) => run(() => budgetStore.saveItems(items));
  const saveIncomes = async (list: IncomeItem[]) => {
    for (const i of list) await run(() => budgetStore.saveIncome(i));
  };

  /* ───────── 지출 ───────── */
  const teamId: TeamId = tab === 'total' ? 'hq' : tab;
  const teamItems = doc.items.filter((i) => i.teamId === teamId);
  const expenseRows: SheetRow[] = teamItems.map((it) => {
    const acc = it.hang ? getAccount(it.hang) : null;
    const a = itemAmount(it, stage);
    return {
      id: it.id,
      group: it.name,
      jang: it.jang || acc?.jang || '',
      hang: it.hang,
      hangHint: acc?.description ?? '',
      fund: it.fund,
      amount: a.amount,
      fallback: a.fallback,
      basis: it.basis ?? '',
      note: it.note,
      extra:
        stage === '결산안' ? (
          <button
            type="button"
            onClick={() => setDetail(it)}
            className={`ml-2 mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
              it.receipt ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-brand-50 text-brand ring-brand-100'
            }`}
          >
            증빙 {it.receipt ? 1 : 0}/1
          </button>
        ) : undefined,
    };
  });
  const itemById = new Map(doc.items.map((i) => [i.id, i]));

  const patchItem = (row: SheetRow, p: RowPatch) => {
    const it = itemById.get(row.id);
    if (!it) return;
    let next: BudgetItem = { ...it };
    if (p.hang !== undefined) next = { ...next, hang: p.hang, jang: getAccount(p.hang).jang };
    if (p.fund) next.fund = p.fund;
    if (p.note !== undefined) next.note = p.note;
    if (p.basis !== undefined) {
      const auto = autoAmount(it.basis ?? '', p.basis, itemAmount(it, stage).amount);
      next.basis = p.basis;
      if (auto !== undefined) next = withItemAmount(next, stage, auto);
    }
    if (p.amount !== undefined) next = withItemAmount(next, stage, p.amount);
    void save(next);
  };

  const patchItemGroup = (rows: SheetRow[], p: { group?: string; jang?: string }) => {
    const list = rows.map((r) => itemById.get(r.id)).filter((x): x is BudgetItem => !!x);
    void saveAll(
      list.map((it) => {
        let next = { ...it };
        if (p.group !== undefined) next.name = p.group;
        if (p.jang !== undefined) {
          next.jang = p.jang;
          if (next.hang && getAccount(next.hang).jang !== p.jang) next.hang = '';
        }
        return next;
      }),
    );
  };

  const addItemRow = async (group: string, jang: string, like: SheetRow) => {
    const it = blankItem(teamId, { name: group, jang, fund: like.fund, unitLabel: '식' });
    if (await save(it)) focusLater(`#row-${it.id} [data-col="hang"]`);
  };
  const addItemGroup = async () => {
    const it = blankItem(teamId, { name: '', jang: '정기 사업비', unitLabel: '식' });
    if (await save(it)) focusLater(`#row-${it.id} [data-col="group"]`);
  };
  const deleteItem = (row: SheetRow) => {
    const it = itemById.get(row.id);
    if (!it) return;
    const empty = !it.budgetAmount && it.actualAmount === null && !it.basis?.trim() && !it.receipt;
    if (empty) void run(() => budgetStore.deleteItem(it.id));
    else setConfirm({ kind: 'item', item: it });
  };

  /* ───────── 수입 ───────── */
  const teamIncomes = doc.incomes.filter((i) => incomeTeam(i) === teamId);
  const incomeRows: SheetRow[] = teamIncomes.map((i) => {
    const a = incomeAmount(i, stage);
    return { id: i.id, group: i.name, jang: i.gwan, hang: '', hangHint: '', fund: i.fund, amount: a.amount, fallback: a.fallback, basis: i.basis, note: i.note };
  });
  const incomeById = new Map(doc.incomes.map((i) => [i.id, i]));

  const patchIncome = (row: SheetRow, p: RowPatch) => {
    const inc = incomeById.get(row.id);
    if (!inc) return;
    let next: IncomeItem = { ...inc };
    if (p.fund) next.fund = p.fund;
    if (p.note !== undefined) next.note = p.note;
    if (p.basis !== undefined) {
      const auto = autoAmount(inc.basis, p.basis, incomeAmount(inc, stage).amount);
      next.basis = p.basis;
      if (auto !== undefined) next = withIncomeAmount(next, stage, auto);
    }
    if (p.amount !== undefined) next = withIncomeAmount(next, stage, p.amount);
    void run(() => budgetStore.saveIncome(next));
  };
  const patchIncomeGroup = (rows: SheetRow[], p: { group?: string; jang?: string }) => {
    const list = rows.map((r) => incomeById.get(r.id)).filter((x): x is IncomeItem => !!x);
    void saveIncomes(
      list.map((i) => ({
        ...i,
        ...(p.group !== undefined ? { name: p.group } : {}),
        ...(p.jang && (INCOME_GWANS as string[]).includes(p.jang) ? { gwan: p.jang as IncomeGwan } : {}),
      })),
    );
  };
  const addIncomeRow = async (group: string, jang: string, like: SheetRow) => {
    const inc = { ...blankIncome({ gwan: (jang || '학생경비') as IncomeGwan, name: group }), fund: like.fund, teamId };
    if (await run(() => budgetStore.saveIncome(inc))) focusLater(`#row-${inc.id} [data-col="${inc.fund}"]`);
  };
  const addIncomeGroup = async () => {
    const inc = { ...blankIncome({ gwan: '학생경비', name: '' }), teamId };
    if (await run(() => budgetStore.saveIncome(inc))) focusLater(`#row-${inc.id} [data-col="group"]`);
  };
  const deleteIncome = (row: SheetRow) => {
    const inc = incomeById.get(row.id);
    if (!inc) return;
    if (!inc.amount && inc.actualAmount === null && !inc.basis.trim()) void run(() => budgetStore.deleteIncome(inc.id));
    else setConfirm({ kind: 'income', income: inc });
  };

  /* ───────── 기타 ───────── */
  const issues = auditDocument(doc);
  const jump = (itemId: string) => {
    const it = itemById.get(itemId);
    if (!it) return;
    setTab(it.teamId);
    setHighlightId(itemId);
  };

  const exportJson = async () => {
    const json = await run(() => budgetStore.exportJson());
    if (!json) return;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `HanST_2027_backup_${stamp()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('백업 파일을 내려받았습니다');
  };
  const importJson = async (file: File | undefined) => {
    if (!file) return;
    if (await run(async () => budgetStore.importJson(await file.text()))) toast('백업 파일로 복원했습니다');
  };

  const runConfirm = async () => {
    const c = confirm;
    setConfirm(null);
    if (!c) return;
    if (c.kind === 'item') await run(() => budgetStore.deleteItem(c.item.id));
    else if (c.kind === 'income') await run(() => budgetStore.deleteIncome(c.income.id));
    else if (await run(() => budgetStore.resetAll())) toast('모든 내용을 비웠습니다');
  };

  const counts = (t: TeamId) => doc.items.filter((i) => i.teamId === t).length + doc.incomes.filter((i) => incomeTeam(i) === t).length;
  const stageHint = STAGES.find((s) => s.id === stage)?.hint;

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-6">
      <MetaHeader doc={doc} modeSwitch={modeSwitch} onSave={(m) => run(() => budgetStore.updateMeta(m))}>
        <button type="button" className="btn-secondary" onClick={() => downloadCsv(doc.items, 'all')} disabled={!doc.items.length}>
          예산안 내려받기
        </button>
      </MetaHeader>

      <ShareBar doc={doc} onToast={toast} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="단계">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={stage === s.id}
              onClick={() => setStage(s.id)}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                stage === s.id ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub hover:text-ink'
              }`}
            >
              {s.id}
            </button>
          ))}
          <span className="text-sm text-ink-sub">{stageHint}</span>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="팀">
          {TEAMS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                tab === t.id ? 'border-transparent text-white' : 'border-line bg-white text-ink hover:border-slate-300'
              }`}
              style={tab === t.id ? { backgroundColor: t.color } : undefined}
            >
              {tab !== t.id && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />}
              {t.name}
              <span className={`num font-medium ${tab === t.id ? 'text-white/80' : 'text-ink-mute'}`}>{counts(t.id)}</span>
            </button>
          ))}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'total'}
            onClick={() => setTab('total')}
            className={`rounded-xl border px-3.5 py-2 text-sm font-bold ${tab === 'total' ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink'}`}
          >
            총계
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          {tab === 'total' ? (
            <>
              <FundSummaryTable doc={doc} stage={stage === '결산안' ? '결산안' : '예산안'} />
              <TeamTotalTable teams={teamSummaries(doc)} showActual={stage === '결산안'} />
            </>
          ) : (
            <>
              <LedgerSection
                title="수입"
                grid="income"
                rows={incomeRows}
                jangOptions={INCOME_GWANS}
                groupPlaceholder="수입명 (예: 총학생회 지원금)"
                addGroupLabel="수입에 관 추가"
                addRowLabel="줄 추가"
                highlightId={highlightId}
                onPatch={patchIncome}
                onPatchGroup={patchIncomeGroup}
                onAddRow={addIncomeRow}
                onAddGroup={addIncomeGroup}
                onDelete={deleteIncome}
              />
              <LedgerSection
                title="지출"
                grid="expense"
                rows={expenseRows}
                jangOptions={EXPENSE_JANGS}
                hangOptions={expenseHangOptions}
                groupPlaceholder="사업명"
                addGroupLabel="지출에 관 추가"
                addRowLabel="항 추가"
                highlightId={highlightId}
                onPatch={patchItem}
                onPatchGroup={patchItemGroup}
                onAddRow={addItemRow}
                onAddGroup={addItemGroup}
                onDelete={deleteItem}
              />
              <p className="text-xs leading-relaxed text-ink-sub">
                칸을 벗어나면 자동 저장됩니다 · Enter 아래 칸 · Esc 입력 취소 · 산출근거에 <span className="num">상품권 5,000 × 5 + 배달 100,000</span>처럼 적으면 금액이 자동으로 채워집니다.
              </p>
            </>
          )}
        </div>

        <aside className="grid content-start gap-4 md:grid-cols-3 2xl:grid-cols-1">
          <AuditPanel issues={issues} onJump={jump} />
          <AccountFinder />
          <section className="card flex flex-col gap-2 p-4 text-sm">
            <h2 className="text-base font-bold text-ink">파일</h2>
            <p className="text-xs text-ink-sub">내용은 이 브라우저에 저장됩니다. 다른 컴퓨터로 옮길 땐 백업 파일을 쓰세요.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={exportJson}><FileDown className="h-4 w-4" /> 백업</button>
              <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> 복원</button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" className="btn-ghost hover:text-over" onClick={() => setConfirm({ kind: 'reset' })}><Trash className="h-4 w-4" /> 전체 비우기</button>
            </div>
          </section>
        </aside>
      </div>

      <ItemFormDialog
        open={!!detail}
        item={detail}
        defaultTeam={detail?.teamId ?? 'all'}
        onSave={async (item) => !!(await save(item))}
        onClose={() => setDetail(null)}
      />
      <ConfirmModal
        open={!!confirm}
        title={confirm?.kind === 'reset' ? '모든 내용을 비울까요?' : '이 줄을 삭제할까요?'}
        message={
          confirm?.kind === 'reset'
            ? '수입·지출·영수증이 모두 지워집니다(문서 제목과 기구 이름은 유지). 먼저 백업을 받아 두세요.'
            : '적어 둔 금액과 산출근거가 함께 지워집니다.'
        }
        confirmLabel={confirm?.kind === 'reset' ? '전체 비우기' : '삭제'}
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => void runConfirm()}
      />
    </main>
  );
}

/* ───────── 상단: 제목·기구 이름 바로 고치기 ───────── */
function MetaHeader({
  doc, modeSwitch, onSave, children,
}: {
  doc: BudgetDocument;
  modeSwitch: ReactNode;
  onSave: (m: { title?: string; orgName?: string }) => void;
  children: ReactNode;
}) {
  const [title, setTitle] = useState(doc.meta.title);
  const [org, setOrg] = useState(doc.meta.orgName);
  useEffect(() => setTitle(doc.meta.title), [doc.meta.title]);
  useEffect(() => setOrg(doc.meta.orgName), [doc.meta.orgName]);
  return (
    <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 flex-1">
        <input
          aria-label="문서 제목"
          className="-ml-1 w-full rounded-md border border-transparent bg-transparent px-1 text-2xl font-bold text-ink hover:border-line focus:border-brand focus:outline-none sm:text-3xl"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== doc.meta.title && onSave({ title: title.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <label className="mt-1 flex items-center gap-2 text-sm">
          <span className="shrink-0 text-ink-sub">서류에 찍히는 기구 이름</span>
          <input
            className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-0.5 font-medium text-ink hover:border-line focus:border-brand focus:outline-none"
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            onBlur={() => org.trim() && org !== doc.meta.orgName && onSave({ orgName: org.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {modeSwitch}
        <span className="num px-1 text-sm text-ink-sub">v{doc.meta.version} 저장됨</span>
        {children}
      </div>
    </header>
  );
}

/* ───────── 공유 링크: 주소 + 복사 ───────── */
function ShareBar({ doc, onToast }: { doc: BudgetDocument; onToast: (m: string, k?: 'success' | 'error') => void }) {
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = useMemo(() => (origin ? `${origin}/?s=${DEFAULT_SHARE_ID}#d=${encodeShareHash(doc)}` : ''), [origin, doc]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      onToast('공유 링크를 복사했습니다');
    } catch {
      onToast('복사하지 못했습니다. 주소를 직접 선택해 복사하세요.', 'error');
    }
  };
  return (
    <section aria-label="공유 링크" className="flex flex-col gap-1.5 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-line sm:flex-row sm:items-center sm:gap-3 sm:p-4">
      <span className="shrink-0 text-sm font-semibold text-ink-sub">공유 링크</span>
      <input readOnly aria-label="공유 링크 주소" value={url} onFocus={(e) => e.currentTarget.select()} className="input num min-w-0 flex-1 bg-white text-sm" />
      <button type="button" className="btn-primary shrink-0" onClick={copy} disabled={!url}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} 복사
      </button>
    </section>
  );
}
