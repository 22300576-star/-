'use client';

import { Equal, FileText, Receipt } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getAccount } from '@/lib/accounts';
import { actualOf, confirmedBudget, diffOf, resolveStatus, suggestStatus } from '@/lib/calc';
import { num } from '@/lib/format';
import { TEAMS } from '@/lib/teams';
import { PAYMENT_METHODS, STORED_STATUSES, type BudgetItem, type TeamId } from '@/lib/types';
import { Diff } from '../../ui/Money';
import { StatusBadge } from '../../ui/StatusBadge';
import { TeamBadge } from '../../ui/TeamBadge';
import { AmountCell, SelectCell } from '../cells';
import type { StepProps } from './types';

const GRID = 'settle';
type Quick = 'all' | 'unpaid' | 'noReceipt' | 'pending' | 'over';
const QUICK: { id: Quick; label: string; test: (i: BudgetItem) => boolean }[] = [
  { id: 'all', label: '전체', test: () => true },
  { id: 'unpaid', label: '미집행', test: (i) => i.actualAmount === null },
  { id: 'noReceipt', label: '영수증 없음', test: (i) => i.actualAmount !== null && !i.receipt },
  { id: 'pending', label: '정산 전', test: (i) => i.actualAmount !== null && i.status !== '정산완료' },
  { id: 'over', label: '예산초과', test: (i) => actualOf(i) > confirmedBudget(i) },
];

export function SettleStep({ doc, act, goto, highlightId }: StepProps) {
  const [quick, setQuick] = useState<Quick>('all');
  const [team, setTeam] = useState<TeamId | 'all'>('all');

  useEffect(() => {
    if (!highlightId) return;
    setQuick('all');
    setTeam('all');
    setTimeout(() => document.getElementById(`settle-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }, [highlightId]);

  const items = useMemo(() => {
    const test = QUICK.find((q) => q.id === quick)!.test;
    const order = new Map(TEAMS.map((t, i) => [t.id, i]));
    return doc.items
      .filter((i) => (team === 'all' || i.teamId === team) && test(i))
      .sort((a, b) => (order.get(a.teamId)! - order.get(b.teamId)!));
  }, [doc.items, quick, team]);

  const counts = Object.fromEntries(QUICK.map((q) => [q.id, doc.items.filter(q.test).length])) as Record<Quick, number>;
  const executed = doc.items.filter((i) => i.actualAmount !== null).length;
  const done = doc.items.filter((i) => i.status === '정산완료').length;

  /** 결산액·영수증이 바뀌면 상태를 자동 제안 */
  const saveActual = (it: BudgetItem, actual: number | null) =>
    act.saveItem({
      ...it,
      actualAmount: actual,
      status: suggestStatus(it.status, actual, !!it.receipt),
      executedAt: actual !== null && !it.executedAt ? new Date().toISOString().slice(0, 10) : it.executedAt,
    });

  if (doc.items.length === 0) {
    return (
      <section className="card flex flex-col items-center gap-3 p-10 text-center">
        <p className="font-semibold text-ink">아직 편성된 항목이 없습니다.</p>
        <p className="text-sm text-ink-sub">예산 편성 단계에서 항목을 만든 뒤 실제 지출을 기록하세요.</p>
        <button type="button" className="btn-primary" onClick={() => goto('plan')}>예산 편성으로 가기</button>
      </section>
    );
  }

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">집행·정산 기록</h2>
          <p className="mt-1 text-sm text-ink-sub">
            결산액을 적으면 집행일자(오늘)와 상태가 자동으로 채워집니다. 영수증·지출 사유는 오른쪽 &lsquo;영수증·상세&rsquo;에서 등록하세요.
          </p>
        </div>
        <dl className="flex gap-4 text-right text-xs">
          <div><dt className="text-ink-sub">집행 기록</dt><dd className="num text-base font-bold">{executed}/{doc.items.length}</dd></div>
          <div><dt className="text-ink-sub">정산완료</dt><dd className="num text-base font-bold text-emerald-700">{done}/{doc.items.length}</dd></div>
        </dl>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="빠른 필터">
          {QUICK.map((q) => (
            <button
              key={q.id}
              type="button"
              aria-pressed={quick === q.id}
              onClick={() => setQuick(q.id)}
              className={`chip min-h-[32px] px-2.5 text-xs ${quick === q.id ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub'}`}
            >
              {q.label} <span className="num opacity-70">{counts[q.id]}</span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-ink-sub">
          팀
          <select className="input w-36 py-1.5" value={team} onChange={(e) => setTeam(e.target.value as TeamId | 'all')}>
            <option value="all">전체 팀</option>
            {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="th w-24">팀</th>
              <th className="th">항목</th>
              <th className="th w-28 text-right">예산액</th>
              <th className="th w-40 text-right">결산액(원)</th>
              <th className="th w-28 text-right">차액</th>
              <th className="th w-36">집행일자</th>
              <th className="th w-32">결제수단</th>
              <th className="th w-32">상태</th>
              <th className="th w-28 text-center">영수증·상세</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={9} className="td py-10 text-center text-ink-sub">이 조건에 맞는 항목이 없습니다.</td></tr>
            )}
            {items.map((it, row) => {
              const status = resolveStatus(it);
              return (
                <tr key={it.id} id={`settle-${it.id}`} className={highlightId === it.id ? 'row-flash' : ''}>
                  <td className="td"><TeamBadge teamId={it.teamId} /></td>
                  <td className="td">
                    <div className="font-semibold">{it.name || <span className="text-ink-mute">(이름 없음)</span>}</div>
                    <div className="text-xs text-ink-sub">{getAccount(it.hang).hang}{it.vendor && ` · ${it.vendor}`}</div>
                  </td>
                  <td className="td num text-right">{num(confirmedBudget(it))}</td>
                  <td className="td p-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="btn-icon h-8 w-8 shrink-0"
                        title="예산액과 같은 금액으로 채우기"
                        aria-label={`${it.name} 결산액을 예산액과 같게`}
                        onClick={() => saveActual(it, confirmedBudget(it))}
                      >
                        <Equal className="h-4 w-4" />
                      </button>
                      <AmountCell grid={GRID} row={row} col="actual" label={`${it.name} 결산액`} nullable placeholder="미집행" value={it.actualAmount} onCommit={(v) => saveActual(it, v)} />
                    </div>
                  </td>
                  <td className="td text-right">{it.actualAmount === null ? <span className="text-ink-mute">—</span> : <Diff value={diffOf(it)} />}</td>
                  <td className="td p-1">
                    <input
                      type="date"
                      aria-label={`${it.name} 집행일자`}
                      data-grid={GRID}
                      data-row={row}
                      data-col="date"
                      className="input num border-transparent bg-transparent px-2 py-1.5 hover:border-line"
                      value={it.executedAt ?? ''}
                      onChange={(e) => act.saveItem({ ...it, executedAt: e.target.value || null })}
                    />
                  </td>
                  <td className="td p-1">
                    <SelectCell
                      grid={GRID}
                      row={row}
                      col="pay"
                      label={`${it.name} 결제수단`}
                      placeholder="선택"
                      value={it.paymentMethod ?? ''}
                      options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))}
                      onCommit={(paymentMethod) => act.saveItem({ ...it, paymentMethod })}
                    />
                  </td>
                  <td className="td p-1">
                    {status === '예산초과' ? (
                      <div className="flex flex-col gap-1">
                        <StatusBadge status="예산초과" />
                        <SelectCell grid={GRID} row={row} col="status" label={`${it.name} 정산 상태`} value={it.status} options={STORED_STATUSES.map((s) => ({ value: s, label: s }))} onCommit={(s) => act.saveItem({ ...it, status: s })} />
                      </div>
                    ) : (
                      <SelectCell grid={GRID} row={row} col="status" label={`${it.name} 정산 상태`} value={it.status} options={STORED_STATUSES.map((s) => ({ value: s, label: s }))} onCommit={(s) => act.saveItem({ ...it, status: s })} />
                    )}
                  </td>
                  <td className="td text-center">
                    <button
                      type="button"
                      onClick={() => act.openDetail(it)}
                      className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                        it.receipt ? 'border-line text-brand hover:bg-brand-50' : 'border-dashed border-amber-400 text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      {it.receipt ? <Receipt className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                      {it.receipt ? '보기·수정' : '등록'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
