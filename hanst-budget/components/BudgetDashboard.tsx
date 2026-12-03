'use client';

import { BarChart3, ListOrdered, Plus, Rows3, Table2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { auditDocument, filterItems, kpiOf, sortItems, statusCounts, teamSummaries } from '@/lib/calc';
import { downloadCsv } from '@/lib/csv';
import { isTeamId, TEAMS } from '@/lib/teams';
import { ITEM_STATUSES, type BudgetDocument, type BudgetItem, type ItemFilter, type ItemStatus, type SortState, type Stage, type TeamId } from '@/lib/types';
import { KpiCards } from './dashboard/KpiCards';
import { TeamBarChart } from './dashboard/TeamBarChart';
import { TeamCardGrid } from './dashboard/TeamCardGrid';
import { DocHeader } from './layout/DocHeader';
import { StageTabs } from './layout/StageTabs';
import { ReceiptModal } from './modals/ReceiptModal';
import { PrintEvidence } from './summary/PrintEvidence';
import { AuditPanel } from './summary/AuditPanel';
import { FundSummaryTable } from './summary/FundSummaryTable';
import { BudgetTable } from './table/BudgetTable';
import { FilterBar } from './table/FilterBar';
import { LedgerView } from './table/LedgerView';
import { MobileItemList } from './table/MobileItemList';
import { TeamTotalTable } from './table/TeamTotalTable';

type View = 'detail' | 'ledger' | 'teams';
const VIEWS: { id: View; label: string; Icon: typeof Rows3 }[] = [
  { id: 'detail', label: '세부 내역', Icon: Rows3 },
  { id: 'ledger', label: '예결산서(장·관·항)', Icon: Table2 },
  { id: 'teams', label: '팀 총계', Icon: ListOrdered },
];

interface Props {
  doc: BudgetDocument;
  mode: 'public' | 'admin';
  headerActions?: ReactNode;
  nav?: ReactNode;
  /** 헤더 바로 아래 (공유 링크 바, 배너 등) */
  top?: ReactNode;
  /** 대시보드와 세부 내역 사이 (관리자 수입·배정 패널) */
  middle?: ReactNode;
  footer?: ReactNode;
  onAdd?: (team: TeamId | 'all') => void;
  onEdit?: (item: BudgetItem) => void;
  onDelete?: (item: BudgetItem) => void;
}

const EMPTY_FILTER: ItemFilter = { team: 'all', statuses: [], query: '' };

function readUrlState(): { filter: ItemFilter; stage: Stage; view: View } {
  const p = new URLSearchParams(window.location.search);
  const team = p.get('team');
  const statuses = (p.get('status') ?? '')
    .split(',')
    .filter((s): s is ItemStatus => (ITEM_STATUSES as string[]).includes(s));
  const view = p.get('view');
  return {
    filter: { team: isTeamId(team) ? team : 'all', statuses, query: p.get('q') ?? '' },
    stage: p.get('stage') === '예산안' ? '예산안' : '결산안',
    view: view === 'ledger' || view === 'teams' ? view : 'detail',
  };
}

function writeUrlState(filter: ItemFilter, stage: Stage, view: View) {
  const p = new URLSearchParams(window.location.search);
  const setOrDel = (k: string, v: string) => (v ? p.set(k, v) : p.delete(k));
  setOrDel('team', filter.team === 'all' ? '' : filter.team);
  setOrDel('status', filter.statuses.join(','));
  setOrDel('q', filter.query);
  setOrDel('stage', stage === '결산안' ? '' : stage);
  setOrDel('view', view === 'detail' ? '' : view);
  const qs = p.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(window.history.state, '', next);
  }
}

export function BudgetDashboard({ doc, mode, headerActions, nav, top, middle, footer, onAdd, onEdit, onDelete }: Props) {
  const [filter, setFilter] = useState<ItemFilter>(EMPTY_FILTER);
  const [stage, setStage] = useState<Stage>('결산안');
  const [view, setView] = useState<View>('detail');
  const [sort, setSort] = useState<SortState>({ key: 'default', dir: 'asc' });
  const [receiptItem, setReceiptItem] = useState<BudgetItem | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [urlReady, setUrlReady] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = readUrlState();
    setFilter(s.filter);
    setStage(s.stage);
    setView(s.view);
    setUrlReady(true);
  }, []);

  useEffect(() => {
    if (urlReady) writeUrlState(filter, stage, view);
  }, [filter, stage, view, urlReady]);

  const settle = stage === '결산안';
  const kpi = useMemo(() => kpiOf(doc), [doc]);
  const teams = useMemo(() => teamSummaries(doc), [doc]);
  const issues = useMemo(() => auditDocument(doc), [doc]);
  const filtered = useMemo(() => sortItems(filterItems(doc.items, filter), sort), [doc.items, filter, sort]);
  const allSorted = useMemo(() => sortItems(doc.items, { key: 'default', dir: 'asc' }), [doc.items]);
  const teamFilteredItems = useMemo(
    () => (filter.team === 'all' ? doc.items : doc.items.filter((i) => i.teamId === filter.team)),
    [doc.items, filter.team],
  );
  const teamCounts = useMemo(() => {
    const c = Object.fromEntries(TEAMS.map((t) => [t.id, 0])) as Record<TeamId, number>;
    doc.items.forEach((i) => (c[i.teamId] += 1));
    return c;
  }, [doc.items]);
  const sCounts = useMemo(() => statusCounts(teamFilteredItems), [teamFilteredItems]);

  const resetFilter = useCallback(() => setFilter(EMPTY_FILTER), []);

  const selectTeamFromCard = (id: TeamId) => {
    setFilter((f) => ({ ...f, team: f.team === id ? 'all' : id }));
    if (view === 'teams') setView('detail');
    requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const jumpToItem = (itemId: string) => {
    setFilter(EMPTY_FILTER);
    setView('detail');
    setStage('결산안');
    setHighlightId(null);
    setTimeout(() => {
      setHighlightId(itemId);
      const candidates = [document.getElementById(`row-${itemId}`), document.getElementById(`card-${itemId}`)];
      const el = candidates.find((c) => c && c.offsetParent !== null);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const onCsv = () => downloadCsv(filtered, filter.team);
  const onPrint = () => window.print();

  return (
    <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <DocHeader meta={doc.meta} mode={mode} onCsv={onCsv} onPrint={onPrint} actions={headerActions} nav={nav} />
      {top}
      <StageTabs stage={stage} onChange={setStage} />
      <KpiCards kpi={kpi} stage={stage} />

      <section aria-labelledby="team-compare" className="flex flex-col gap-3">
        <h2 id="team-compare" className="section-title flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-brand" aria-hidden /> 6개 팀별 비교
        </h2>
        <div className="card avoid-break p-3 sm:p-5">
          <p className="mb-2 text-sm text-ink-sub">{settle ? '팀별 배정 예산 대비 결산액' : '팀별 배정 예산'} (단위: 원)</p>
          <TeamBarChart teams={teams} showActual={settle} />
        </div>
        <TeamCardGrid teams={teams} selected={filter.team} onSelect={selectTeamFromCard} showActual={settle} />
      </section>

      {middle}

      <section ref={tableRef} aria-labelledby="detail-title" className="no-print flex scroll-mt-4 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="detail-title" className="section-title">세부 예결산 내역</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-line bg-white p-0.5" role="tablist" aria-label="보기 전환">
              {VIEWS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={view === id}
                  onClick={() => setView(id)}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-semibold sm:text-sm ${view === id ? 'bg-brand text-white' : 'text-ink-sub hover:text-ink'}`}
                >
                  <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            {onAdd && (
              <button type="button" className="btn-primary" onClick={() => onAdd(filter.team)}>
                <Plus className="h-4 w-4" /> 항목 추가
              </button>
            )}
          </div>
        </div>

        <FilterBar
          filter={filter}
          onChange={setFilter}
          teamCounts={teamCounts}
          totalCount={doc.items.length}
          statusCounts={sCounts}
          totalTabActive={view === 'teams'}
          onTotalTab={() => setView('teams')}
        />

        {view === 'detail' && (
          <>
            <BudgetTable
              items={filtered}
              stage={stage}
              sort={sort}
              onSort={setSort}
              onReceipt={setReceiptItem}
              onEdit={onEdit}
              onDelete={onDelete}
              onReset={resetFilter}
              highlightId={highlightId}
            />
            <MobileItemList items={filtered} stage={stage} onReceipt={setReceiptItem} onEdit={onEdit} onDelete={onDelete} onReset={resetFilter} highlightId={highlightId} />
          </>
        )}
        {view === 'ledger' && <LedgerView incomes={doc.incomes} items={teamFilteredItems} stage={stage} showIncome={filter.team === 'all'} />}
        {view === 'teams' && <TeamTotalTable teams={teams} showActual={settle} />}
      </section>

      {/* 인쇄 전용: 필터와 무관한 전체 항목 + 예결산서 */}
      <section className="print-only print-break">
        <h2 className="section-title mb-2">세부 예결산 내역 (전체 {doc.items.length}건)</h2>
        <BudgetTable items={allSorted} stage={stage} sort={{ key: 'default', dir: 'asc' }} onSort={() => {}} onReceipt={() => {}} printAll />
      </section>
      <section className="print-only print-break">
        <h2 className="section-title mb-2">예결산서 (장·관·항)</h2>
        <LedgerView incomes={doc.incomes} items={doc.items} stage={stage} />
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <FundSummaryTable doc={doc} stage={stage} />
        <AuditPanel issues={issues} onJump={jumpToItem} />
      </div>

      <PrintEvidence items={allSorted} />

      {footer}
      <ReceiptModal item={receiptItem} onClose={() => setReceiptItem(null)} />
    </main>
  );
}
