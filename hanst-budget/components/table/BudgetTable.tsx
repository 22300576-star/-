'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Receipt, Trash2 } from 'lucide-react';
import { accountPath, getAccount } from '@/lib/accounts';
import { basisText, confirmedBudget, diffOf, resolveStatus, totalsOf } from '@/lib/calc';
import { num } from '@/lib/format';
import type { BudgetItem, SortKey, SortState, Stage } from '@/lib/types';
import { Diff, Money } from '../ui/Money';
import { StatusBadge } from '../ui/StatusBadge';
import { TeamBadge } from '../ui/TeamBadge';

interface Props {
  items: BudgetItem[];
  stage: Stage;
  sort: SortState;
  onSort: (s: SortState) => void;
  onReceipt: (item: BudgetItem) => void;
  onEdit?: (item: BudgetItem) => void;
  onDelete?: (item: BudgetItem) => void;
  onReset?: () => void;
  highlightId?: string | null;
  printAll?: boolean;
}

function SortTh({ label, k, sort, onSort, align = 'right' }: { label: string; k: SortKey; sort: SortState; onSort: (s: SortState) => void; align?: 'left' | 'right' }) {
  const active = sort.key === k;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th className={`th ${align === 'right' ? 'text-right' : ''}`} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        className={`inline-flex items-center gap-1 hover:text-ink ${align === 'right' ? 'flex-row-reverse' : ''}`}
        onClick={() => onSort(active && sort.dir === 'desc' ? { key: k, dir: 'asc' } : active && sort.dir === 'asc' ? { key: 'default', dir: 'asc' } : { key: k, dir: 'desc' })}
      >
        {label}
        <Icon className={`h-3.5 w-3.5 ${active ? 'text-brand' : 'text-ink-mute'}`} aria-hidden />
      </button>
    </th>
  );
}

export function BudgetTable({ items, stage, sort, onSort, onReceipt, onEdit, onDelete, onReset, highlightId, printAll }: Props) {
  const editable = !!onEdit;
  const settle = stage === '결산안';
  const t = totalsOf(items);
  const colCount = (settle ? 10 : 6) + (editable ? 1 : 0);

  return (
    <div className={`card ${printAll ? '' : 'hidden md:block'} overflow-x-auto lg:overflow-visible`}>
      <table className="w-full min-w-[960px] border-separate border-spacing-0 lg:min-w-0">
        <caption className="sr-only">세부 예결산 내역</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            {settle ? <SortTh label="집행일자" k="executedAt" sort={sort} onSort={onSort} align="left" /> : null}
            <th className="th">팀명</th>
            <th className="th">비목</th>
            <th className="th">세부 항목명</th>
            {!settle && <th className="th">산출근거</th>}
            <SortTh label="예산액(원)" k="budget" sort={sort} onSort={onSort} />
            {settle && <SortTh label="결산액(원)" k="actual" sort={sort} onSort={onSort} />}
            {settle && <SortTh label="차액(원)" k="diff" sort={sort} onSort={onSort} />}
            {settle && <th className="th">결제수단</th>}
            {settle && <th className="th text-center">영수증</th>}
            {settle ? <th className="th">상태</th> : <th className="th">재원</th>}
            {editable && <th className="th text-center no-print">관리</th>}
          </tr>
        </thead>
        <tbody>
          {items.length === 0 && (
            <tr>
              <td colSpan={colCount} className="td py-12 text-center text-ink-sub">
                조건에 맞는 항목이 없습니다.
                {onReset && (
                  <button type="button" className="btn-secondary ml-3" onClick={onReset}>필터 초기화</button>
                )}
              </td>
            </tr>
          )}
          {items.map((it) => {
            const acc = getAccount(it.hang);
            const executed = it.actualAmount !== null;
            return (
              <tr
                key={it.id}
                id={printAll ? undefined : `row-${it.id}`}
                className={`group hover:bg-slate-50 ${editable ? 'cursor-pointer' : ''} ${highlightId === it.id ? 'row-flash' : ''}`}
                onClick={editable ? () => onEdit?.(it) : undefined}
              >
                {settle && <td className="td num whitespace-nowrap text-ink-sub">{it.executedAt ?? <span className="text-ink-mute">—</span>}</td>}
                <td className="td"><TeamBadge teamId={it.teamId} /></td>
                <td className="td">
                  <div className="whitespace-nowrap font-medium" title={acc.description}>{acc.hang}</div>
                  <div className="whitespace-nowrap text-xs text-ink-mute">{accountPath(it.hang)}</div>
                </td>
                <td className="td">
                  <div className="font-semibold text-ink">{it.name}</div>
                  {it.vendor && <div className="text-xs text-ink-sub">{it.vendor}</div>}
                </td>
                {!settle && <td className="td num whitespace-nowrap text-xs text-ink-sub">{basisText(it)}</td>}
                <td className="td text-right">
                  {it.revisedAmount !== null && <span className="mr-1 rounded bg-indigo-50 px-1 text-[10px] font-bold text-indigo-700">추경</span>}
                  <Money value={confirmedBudget(it)} className="font-medium" />
                </td>
                {settle && <td className="td text-right"><Money value={it.actualAmount} className="font-semibold" /></td>}
                {settle && <td className="td text-right"><Diff value={diffOf(it)} muted={!executed} /></td>}
                {settle && <td className="td whitespace-nowrap text-ink-sub">{it.paymentMethod ?? <span className="text-ink-mute">—</span>}</td>}
                {settle && (
                  <td className="td text-center">
                    {it.receipt ? (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onReceipt(it); }}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold text-brand hover:bg-brand-50"
                        aria-label={`${it.name} 영수증 보기`}
                      >
                        <Receipt className="h-4 w-4" /> 보기
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onReceipt(it); }}
                        className="text-xs text-ink-mute underline-offset-2 hover:underline"
                        aria-label={`${it.name} 지출 상세 보기 (영수증 없음)`}
                      >
                        없음
                      </button>
                    )}
                  </td>
                )}
                {settle ? <td className="td"><StatusBadge status={resolveStatus(it)} /></td> : <td className="td whitespace-nowrap text-xs text-ink-sub">{it.fund}</td>}
                {editable && (
                  <td className="td no-print whitespace-nowrap text-center">
                    <button type="button" className="btn-icon h-9 w-9" aria-label={`${it.name} 수정`} onClick={(e) => { e.stopPropagation(); onEdit?.(it); }}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" className="btn-icon h-9 w-9 hover:text-over" aria-label={`${it.name} 삭제`} onClick={(e) => { e.stopPropagation(); onDelete?.(it); }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 z-10">
          <tr className="bg-slate-100 font-bold">
            <td className="border-t-2 border-slate-300 px-3 py-3 text-sm" colSpan={settle ? 4 : 4}>
              소계 <span className="num ml-1 text-xs font-semibold text-ink-sub">{t.count}건</span>
            </td>
            <td className="num border-t-2 border-slate-300 px-3 py-3 text-right text-sm">{num(t.budget)}</td>
            {settle && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right text-sm">{num(t.actual)}</td>}
            {settle && <td className="border-t-2 border-slate-300 px-3 py-3 text-right text-sm"><Diff value={t.diff} /></td>}
            <td className="border-t-2 border-slate-300" colSpan={(settle ? 3 : 1) + (editable ? 1 : 0)} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
