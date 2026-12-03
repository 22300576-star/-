'use client';

import { BookOpen, Check, Copy, FileDown, FileUp, Trash } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FundSummaryTable } from '@/components/summary/FundSummaryTable';
import { AuditPanel } from '@/components/summary/AuditPanel';
import { TeamTotalTable } from '@/components/table/TeamTotalTable';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { accountKey, getAccount, gwanChoices, hangChoices, hangDescription, INCOME_JANG, JANGS, type CatalogKind } from '@/lib/accounts';
import { budgetStore, DEFAULT_SHARE_ID, encodeShareHash } from '@/lib/budgetStore';
import { auditDocument, confirmedBudget, suggestStatus, teamSummaries } from '@/lib/calc';
import { downloadCsv } from '@/lib/csv';
import { num, stamp } from '@/lib/format';
import { blankIncome, blankItem } from '@/lib/items';
import {
  applyIncomeLines, applyItemLines, blankLine, incomeStage, itemStage, linesFor, linesSummary, splitText, sumLines, type StageAmount,
} from '@/lib/lines';
import { getTeam, TEAMS } from '@/lib/teams';
import type { BasisLine, BudgetDocument, BudgetItem, IncomeGwan, IncomeItem, Pumui, SheetStage, TeamId } from '@/lib/types';
import { useBudget } from '@/lib/useBudget';
import { AccountFinder } from './AccountFinder';
import { BasisDialog } from './BasisDialog';
import { LedgerSection, type SheetRow } from './LedgerSection';
import { PumuiDialog } from './PumuiDialog';
import { NightCard } from '@/components/brand/Brand';

const STAGES: { id: SheetStage; hint: string }[] = [
  { id: '예산안', hint: '편성 금액을 적습니다.' },
  { id: '추가경정안', hint: '바뀐 금액만 적습니다. 비워 두면 예산안 금액을 그대로 씁니다.' },
  { id: '결산안', hint: '실제로 쓴 금액을 적습니다. 품의서를 올리고 결산안에 반영할 수 있습니다.' },
];

const incomeTeam = (i: IncomeItem): TeamId => i.teamId ?? 'hq';
const incomeJang = (i: IncomeItem) => i.jang ?? INCOME_JANG[i.gwan] ?? '';
const itemJang = (it: BudgetItem) => it.jang ?? (it.hang ? getAccount(it.hang).jang : '');

/** 항이 지금 장·관에서 고를 수 있는 값일 때만 보여 준다 */
function validHang(kind: CatalogKind, jang: string, gwan: string, hang: string) {
  return hangChoices(kind, jang, gwan).some((h) => h.hang === hang) ? hang : '';
}

/** 장을 바꿨을 때 관 값을 정리 */
function gwanAfterJang(kind: CatalogKind, prevJang: string, jang: string, gwan: string): string {
  const next = gwanChoices(kind, jang);
  if (next === null) return gwanChoices(kind, prevJang) === null ? gwan : '';
  if (next.length === 1) return next[0];
  return next.includes(gwan) ? gwan : '';
}

function rowFrom(base: Omit<SheetRow, 'student' | 'nonStudent' | 'total' | 'empty' | 'inherited' | 'summary' | 'splitText'>, amt: StageAmount, shown: BasisLine[]): SheetRow {
  const summary = linesSummary(shown);
  return {
    ...base,
    student: amt.학생회비,
    nonStudent: amt.비학생회비,
    total: amt.total,
    empty: amt.empty,
    inherited: amt.inherited,
    summary,
    splitText: amt.empty ? '' : splitText(amt),
  };
}

type Tab = TeamId | 'total';
type BasisTarget = { kind: CatalogKind; id: string } | null;
type Confirm = { kind: 'item'; item: BudgetItem } | { kind: 'income'; income: IncomeItem } | { kind: 'reset' } | null;

export function SheetEditor() {
  const toast = useToast();
  const onError = useCallback((msg: string) => toast(msg, 'error'), [toast]);
  const { doc, run } = useBudget(onError);
  const [stage, setStage] = useState<SheetStage>('예산안');
  const [tab, setTab] = useState<Tab>('hq');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [basisFor, setBasisFor] = useState<BasisTarget>(null);
  const [pumuiFor, setPumuiFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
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

  if (!doc) return <main className="mx-auto max-w-[1400px] px-4 py-10 text-sm text-ink-sub" aria-busy="true">불러오는 중…</main>;

  const focusLater = (selector: string) =>
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(selector);
      el?.focus();
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

  const teamId: TeamId = tab === 'total' ? 'hq' : tab;
  const teamName = getTeam(teamId).name;
  const itemById = new Map(doc.items.map((i) => [i.id, i]));
  const incomeById = new Map(doc.incomes.map((i) => [i.id, i]));
  const saveItems = (items: BudgetItem[]) => run(() => budgetStore.saveItems(items));
  const saveIncomes = async (list: IncomeItem[]) => {
    for (const i of list) await run(() => budgetStore.saveIncome(i));
  };

  /* ───────── 지출 줄 ───────── */
  const itemShownLines = (it: BudgetItem, st: SheetStage): BasisLine[] => {
    const a = itemStage(it, st);
    if (a.inherited) return itemShownLines(it, '예산안');
    return linesFor(it.fund, getAccount(it.hang).hang, it.lines?.[st], a);
  };
  const expenseRows: SheetRow[] = doc.items
    .filter((i) => i.teamId === teamId)
    .map((it) => {
      const jang = itemJang(it);
      const acc = it.hang ? getAccount(it.hang) : null;
      const hang = acc ? validHang('expense', jang, it.name, acc.hang) : '';
      const n = it.pumui?.length ?? 0;
      return rowFrom(
        {
          id: it.id,
          jang,
          gwan: it.name,
          hang,
          hangHint: hang ? hangDescription('expense', hang) : '',
          extra: (
            <button
              type="button"
              onClick={() => setPumuiFor(it.id)}
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                n ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-brand-50 text-brand ring-brand-100'
              }`}
            >
              {n ? `품의 ${n}장` : '품의'}
            </button>
          ),
        },
        itemStage(it, stage),
        itemShownLines(it, stage),
      );
    });

  const patchItemGroup = (rows: SheetRow[], p: { jang?: string; gwan?: string }) => {
    const list = rows.map((r) => itemById.get(r.id)).filter((x): x is BudgetItem => !!x);
    void saveItems(
      list.map((it) => {
        const prevJang = itemJang(it);
        const jang = p.jang ?? prevJang;
        let gwan = p.gwan ?? it.name;
        if (p.jang !== undefined) gwan = gwanAfterJang('expense', prevJang, jang, gwan);
        const choices = hangChoices('expense', jang, gwan);
        const cur = it.hang ? getAccount(it.hang).hang : '';
        let hang = choices.some((h) => h.hang === cur) ? cur : '';
        if (!hang && choices.length === 1) hang = choices[0].hang;
        return { ...it, jang, name: gwan, hang: hang ? accountKey({ jang, hang }) : '' };
      }),
    );
  };
  const setItemHang = (row: SheetRow, hang: string) => {
    const it = itemById.get(row.id);
    if (it) void saveItems([{ ...it, jang: row.jang, hang: accountKey({ jang: row.jang, hang }) }]);
  };
  const addItemRow = async (group: SheetRow[]) => {
    const first = itemById.get(group[0].id);
    const it = blankItem(teamId, { name: group[0].gwan, jang: group[0].jang, fund: first?.fund ?? '학생회비', unitLabel: '식' });
    if (await saveItems([it])) focusLater(`#row-${it.id} [data-col="hang"]`);
  };
  const addItemGroup = async () => {
    const it = blankItem(teamId, { name: '', jang: '', fund: '학생회비', unitLabel: '식' });
    if (await saveItems([it])) focusLater(`#row-${it.id} [data-col="jang"]`);
  };
  const deleteItem = (row: SheetRow) => {
    const it = itemById.get(row.id);
    if (!it) return;
    const empty = !it.budgetAmount && it.actualAmount === null && it.revisedAmount === null && !it.pumui?.length && !it.receipt;
    if (empty) void run(() => budgetStore.deleteItem(it.id));
    else setConfirm({ kind: 'item', item: it });
  };

  /* ───────── 수입 줄 ───────── */
  const incomeShownLines = (i: IncomeItem, st: SheetStage): BasisLine[] => {
    const a = incomeStage(i, st);
    if (a.inherited) return incomeShownLines(i, '예산안');
    return linesFor(i.fund, i.gwan, i.lines?.[st], a);
  };
  const incomeRows: SheetRow[] = doc.incomes
    .filter((i) => incomeTeam(i) === teamId)
    .map((i) => {
      const jang = incomeJang(i);
      const hang = validHang('income', jang, i.name, i.gwan);
      return rowFrom(
        { id: i.id, jang, gwan: i.name, hang, hangHint: hang ? hangDescription('income', hang) : '' },
        incomeStage(i, stage),
        incomeShownLines(i, stage),
      );
    });

  const patchIncomeGroup = (rows: SheetRow[], p: { jang?: string; gwan?: string }) => {
    const list = rows.map((r) => incomeById.get(r.id)).filter((x): x is IncomeItem => !!x);
    void saveIncomes(
      list.map((i) => {
        const prevJang = incomeJang(i);
        const jang = p.jang ?? prevJang;
        let gwan = p.gwan ?? i.name;
        if (p.jang !== undefined) gwan = gwanAfterJang('income', prevJang, jang, gwan);
        const choices = hangChoices('income', jang, gwan);
        let hang = choices.some((h) => h.hang === i.gwan) ? i.gwan : '';
        if (!hang && choices.length === 1) hang = choices[0].hang;
        return { ...i, jang, name: gwan, gwan: (hang || i.gwan) as IncomeGwan };
      }),
    );
  };
  const setIncomeHang = (row: SheetRow, hang: string) => {
    const i = incomeById.get(row.id);
    if (i) void saveIncomes([{ ...i, jang: row.jang, gwan: hang as IncomeGwan }]);
  };
  const addIncomeRow = async (group: SheetRow[]) => {
    const first = incomeById.get(group[0].id);
    const inc: IncomeItem = { ...blankIncome({ name: group[0].gwan }), jang: group[0].jang, fund: first?.fund ?? '학생회비', teamId };
    if (await run(() => budgetStore.saveIncome(inc))) focusLater(`#row-${inc.id} [data-col="hang"]`);
  };
  const addIncomeGroup = async () => {
    const inc: IncomeItem = { ...blankIncome({ name: '' }), jang: '', teamId };
    if (await run(() => budgetStore.saveIncome(inc))) focusLater(`#row-${inc.id} [data-col="jang"]`);
  };
  const deleteIncome = (row: SheetRow) => {
    const inc = incomeById.get(row.id);
    if (!inc) return;
    if (!inc.amount && inc.actualAmount === null && inc.revisedAmount == null) void run(() => budgetStore.deleteIncome(inc.id));
    else setConfirm({ kind: 'income', income: inc });
  };

  /* ───────── 산출근거 편집 ───────── */
  const basisItem = basisFor?.kind === 'expense' ? itemById.get(basisFor.id) : undefined;
  const basisIncome = basisFor?.kind === 'income' ? incomeById.get(basisFor.id) : undefined;
  const basisPath = (() => {
    if (basisItem) return [teamName, itemJang(basisItem), basisItem.name, basisItem.hang ? getAccount(basisItem.hang).hang : ''].filter(Boolean).join(' · ');
    if (basisIncome) return [teamName, incomeJang(basisIncome), basisIncome.name, basisIncome.gwan].filter(Boolean).join(' · ');
    return '';
  })();
  const basisInitial: BasisLine[] = basisItem
    ? basisItem.lines?.[stage] ?? linesFor(basisItem.fund, getAccount(basisItem.hang).hang, undefined, itemStage(basisItem, stage))
    : basisIncome
      ? basisIncome.lines?.[stage] ?? linesFor(basisIncome.fund, basisIncome.gwan, undefined, incomeStage(basisIncome, stage))
      : [];
  const basisCopy =
    stage === '예산안'
      ? undefined
      : { label: '예산안 산출근거 가져오기', lines: basisItem ? itemShownLines(basisItem, '예산안') : basisIncome ? incomeShownLines(basisIncome, '예산안') : [] };

  const saveBasis = (lines: BasisLine[]) => {
    const same = (a: BasisLine[]) => JSON.stringify(a) === JSON.stringify(basisInitial);
    if (same(lines)) return;
    if (basisItem) {
      let next = applyItemLines(basisItem, stage, lines);
      if (stage === '결산안') next = { ...next, status: suggestStatus(next.status, next.actualAmount, !!next.receipt || !!next.pumui?.length) };
      void saveItems([next]);
    } else if (basisIncome) {
      void run(() => budgetStore.saveIncome(applyIncomeLines(basisIncome, stage, lines)));
    }
  };

  /* ───────── 품의서 ───────── */
  const pumuiItem = pumuiFor ? itemById.get(pumuiFor) : undefined;
  const savePumui = (list: Pumui[]) => {
    if (!pumuiItem) return;
    const actual = pumuiItem.actualAmount;
    void saveItems([{ ...pumuiItem, pumui: list, status: suggestStatus(pumuiItem.status, actual, !!pumuiItem.receipt || list.length > 0) }]);
  };
  const applyPumui = (list: Pumui[]) => {
    if (!pumuiItem) return;
    const lines = list.map((p) => blankLine(pumuiItem.fund, { label: [p.vendor, p.detail].filter(Boolean).join(' ') || '품의서', unitPrice: p.amount }));
    const next = applyItemLines({ ...pumuiItem, pumui: list }, '결산안', lines);
    void saveItems([{ ...next, status: suggestStatus(next.status, next.actualAmount, true) }]);
    toast(`품의서 ${list.length}장을 결산안에 반영했습니다`);
    setPumuiFor(null);
    setStage('결산안');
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
  const sumRows = (rows: SheetRow[]) => rows.reduce((s, r) => ({ s: s.s + r.student, n: s.n + r.nonStudent, t: s.t + r.total }), { s: 0, n: 0, t: 0 });
  const inc = sumRows(incomeRows);
  const exp = sumRows(expenseRows);

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-6">
      <MetaHeader doc={doc} onSave={(m) => run(() => budgetStore.updateMeta(m))}>
        <button type="button" className="btn-petal" onClick={() => downloadCsv(doc.items, 'all')} disabled={!doc.items.length}>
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
                stage === s.id ? 'border-night bg-night text-brand-100 shadow-card' : 'border-line bg-white text-ink-sub hover:border-petal-300 hover:text-ink'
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
                jangs={JANGS}
                gwanChoices={(j) => gwanChoices('income', j)}
                hangChoices={(j, g) => hangChoices('income', j, g)}
                addGroupLabel="수입에 관 추가"
                highlightId={highlightId}
                onPatchGroup={patchIncomeGroup}
                onHang={setIncomeHang}
                onOpenBasis={(r) => setBasisFor({ kind: 'income', id: r.id })}
                onAddRow={addIncomeRow}
                onAddGroup={addIncomeGroup}
                onDelete={deleteIncome}
              />
              <LedgerSection
                title="지출"
                grid="expense"
                rows={expenseRows}
                jangs={JANGS}
                gwanChoices={(j) => gwanChoices('expense', j)}
                hangChoices={(j, g) => hangChoices('expense', j, g)}
                addGroupLabel="지출에 관 추가"
                highlightId={highlightId}
                onPatchGroup={patchItemGroup}
                onHang={setItemHang}
                onOpenBasis={(r) => setBasisFor({ kind: 'expense', id: r.id })}
                onAddRow={addItemRow}
                onAddGroup={addItemGroup}
                onDelete={deleteItem}
              />
              <section aria-labelledby="sum-title" className="flex flex-col gap-2">
                <h2 id="sum-title" className="text-lg font-bold text-ink">총괄</h2>
                <div className="overflow-x-auto rounded-xl border border-line bg-white">
                  <table className="w-full min-w-[520px] border-collapse text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-ink-sub">
                      <tr>
                        <th className="px-3 py-2.5 text-left">{teamName} · {stage}</th>
                        <th className="px-3 py-2.5 text-right">학생회비</th>
                        <th className="px-3 py-2.5 text-right">비학생회비</th>
                        <th className="px-3 py-2.5 text-right">전체</th>
                      </tr>
                    </thead>
                    <tbody className="num">
                      {([
                        ['수입', inc.s, inc.n, inc.t],
                        ['지출', exp.s, exp.n, exp.t],
                        ['잔액(수입-지출)', inc.s - exp.s, inc.n - exp.n, inc.t - exp.t],
                      ] as const).map(([label, s, n, t], i) => (
                        <tr key={label} className={`border-t border-line ${i === 2 ? 'bg-slate-50 font-bold' : ''}`}>
                          <td className="px-3 py-2.5 font-semibold text-ink">{label}</td>
                          {[s, n, t].map((v, k) => (
                            <td key={k} className={`px-3 py-2.5 text-right ${v < 0 ? 'text-over' : 'text-ink'}`}>{v ? num(v) : '—'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="grid content-start gap-4 md:grid-cols-3 2xl:grid-cols-1">
          <AuditPanel issues={issues} onJump={jump} />
          <AccountFinder />
          <section className="card flex flex-col gap-2 p-4 text-sm">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink"><BookOpen className="h-4 w-4" /> 파일</h2>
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

      <BasisDialog
        open={!!basisFor && (!!basisItem || !!basisIncome)}
        path={basisPath}
        stage={stage}
        initial={basisInitial}
        defaultFund={basisItem?.fund ?? basisIncome?.fund ?? '학생회비'}
        copyFrom={basisCopy}
        onSave={saveBasis}
        onClose={() => setBasisFor(null)}
      />
      <PumuiDialog
        open={!!pumuiItem}
        path={pumuiItem ? [teamName, itemJang(pumuiItem), pumuiItem.name, pumuiItem.hang ? getAccount(pumuiItem.hang).hang : ''].filter(Boolean).join(' · ') : ''}
        budget={pumuiItem ? confirmedBudget(pumuiItem) : 0}
        list={pumuiItem?.pumui ?? []}
        onSave={savePumui}
        onApplyToSettle={applyPumui}
        onError={onError}
        onClose={() => setPumuiFor(null)}
      />
      <ConfirmModal
        open={!!confirm}
        title={confirm?.kind === 'reset' ? '모든 내용을 비울까요?' : '이 줄을 삭제할까요?'}
        message={
          confirm?.kind === 'reset'
            ? '수입·지출·품의서가 모두 지워집니다(문서 제목과 기구 이름은 유지). 먼저 백업을 받아 두세요.'
            : '적어 둔 산출근거와 품의서가 함께 지워집니다.'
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
  doc, onSave, children,
}: {
  doc: BudgetDocument;
  onSave: (m: { title?: string; orgName?: string }) => void;
  children: ReactNode;
}) {
  const [title, setTitle] = useState(doc.meta.title);
  const [org, setOrg] = useState(doc.meta.orgName);
  useEffect(() => setTitle(doc.meta.title), [doc.meta.title]);
  useEffect(() => setOrg(doc.meta.orgName), [doc.meta.orgName]);
  const field =
    'rounded-lg border border-transparent bg-transparent px-1.5 hover:border-white/20 focus:border-petal focus:bg-white/5 focus:outline-none';
  return (
    <NightCard className="px-5 py-5 sm:px-7 sm:py-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1">
          <p className="mb-1 px-1.5 text-xs font-semibold text-petal-300">작성 중 · 고치면 바로 저장됩니다</p>
          <input
            aria-label="문서 제목"
            className={`${field} -ml-1.5 w-full font-display text-2xl text-[#F9D7E7] sm:text-[2rem] sm:leading-tight`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== doc.meta.title && onSave({ title: title.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <label className="mt-1.5 flex items-center gap-2 text-sm">
            <span className="shrink-0 pl-0.5 text-brand-100/70">서류에 찍히는 기구 이름</span>
            <input
              className={`${field} min-w-0 flex-1 py-0.5 font-semibold text-brand-100`}
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              onBlur={() => org.trim() && org !== doc.meta.orgName && onSave({ orgName: org.trim() })}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="num inline-flex items-center gap-1.5 px-1 text-sm text-brand-100/70">
            <span className="h-2 w-2 rounded-full bg-petal" aria-hidden />v{doc.meta.version} 저장됨
          </span>
          {children}
        </div>
      </header>
    </NightCard>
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
