'use client';

import { CreditCard, Pencil, Receipt, Trash2 } from 'lucide-react';
import { accountPath, getAccount } from '@/lib/accounts';
import { basisText, confirmedBudget, diffOf, resolveStatus, totalsOf } from '@/lib/calc';
import { num } from '@/lib/format';
import type { BudgetItem, Stage } from '@/lib/types';
import { Diff, Money } from '../ui/Money';
import { StatusBadge } from '../ui/StatusBadge';
import { TeamBadge } from '../ui/TeamBadge';

interface Props {
  items: BudgetItem[];
  stage: Stage;
  onReceipt: (item: BudgetItem) => void;
  onEdit?: (item: BudgetItem) => void;
  onDelete?: (item: BudgetItem) => void;
  onReset?: () => void;
  highlightId?: string | null;
}

export function MobileItemList({ items, stage, onReceipt, onEdit, onDelete, onReset, highlightId }: Props) {
  const settle = stage === '결산안';
  const t = totalsOf(items);
  return (
    <div className="no-print md:hidden">
      {items.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-ink-sub">
          조건에 맞는 항목이 없습니다.
          {onReset && <button type="button" className="btn-secondary" onClick={onReset}>필터 초기화</button>}
        </div>
      ) : (
        <ul className="flex flex-col gap-3 pb-24">
          {items.map((it) => {
            const acc = getAccount(it.hang);
            const executed = it.actualAmount !== null;
            return (
              <li key={it.id} id={`card-${it.id}`} className={`card p-4 ${highlightId === it.id ? 'row-flash' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <TeamBadge teamId={it.teamId} />
                  {settle ? <StatusBadge status={resolveStatus(it)} /> : <span className="text-xs text-ink-sub">{it.fund}</span>}
                </div>
                <p className="mt-2 font-bold leading-snug text-ink">{it.name}</p>
                <p className="mt-0.5 text-xs text-ink-sub">
                  {accountPath(it.hang)} › {acc.hang}
                  {it.vendor && ` · ${it.vendor}`}
                </p>
                {settle ? (
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <dt className="text-ink-sub">예산</dt>
                      <dd className="mt-0.5 text-sm font-semibold"><Money value={confirmedBudget(it)} /></dd>
                    </div>
                    <div>
                      <dt className="text-ink-sub">결산</dt>
                      <dd className="mt-0.5 text-sm font-semibold"><Money value={it.actualAmount} /></dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-ink-sub">차액</dt>
                      <dd className="mt-0.5 text-sm"><Diff value={diffOf(it)} muted={!executed} /></dd>
                    </div>
                  </dl>
                ) : (
                  <div className="mt-3 flex items-end justify-between rounded-lg bg-slate-50 p-3">
                    <span className="num text-xs text-ink-sub">{basisText(it)}</span>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-sub">
                  {settle ? (
                    <span className="inline-flex items-center gap-1">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden />
                      <span className="num">{it.executedAt ?? '미집행'}</span>
                      {it.paymentMethod && <span>· {it.paymentMethod}</span>}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-1">
                    {settle && (
                      <button
                        type="button"
                        onClick={() => onReceipt(it)}
                        className={`inline-flex h-11 items-center gap-1 rounded-lg border px-3 text-xs font-semibold ${
                          it.receipt ? 'border-line text-brand' : 'border-dashed border-line text-ink-mute'
                        }`}
                        aria-label={`${it.name} ${it.receipt ? '영수증 보기' : '지출 상세 (영수증 없음)'}`}
                      >
                        <Receipt className="h-4 w-4" /> {it.receipt ? '영수증' : '없음'}
                      </button>
                    )}
                    {onEdit && (
                      <button type="button" className="btn-icon h-11 w-11" aria-label={`${it.name} 수정`} onClick={() => onEdit(it)}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {onDelete && (
                      <button type="button" className="btn-icon h-11 w-11 hover:text-over" aria-label={`${it.name} 삭제`} onClick={() => onDelete(it)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] backdrop-blur" aria-label="현재 필터 소계">
        <div className="flex items-center justify-between text-xs text-ink-sub">
          <span className="font-bold text-ink">소계 <span className="num font-semibold text-ink-sub">{t.count}건</span></span>
        </div>
        <div className={`mt-1 grid ${settle ? 'grid-cols-3' : 'grid-cols-1'} gap-2 text-xs`}>
          <div>
            <span className="text-ink-sub">예산 </span>
            <span className="num font-bold text-ink">{num(t.budget)}</span>
          </div>
          {settle && (
            <>
              <div className="text-center">
                <span className="text-ink-sub">결산 </span>
                <span className="num font-bold text-ink">{num(t.actual)}</span>
              </div>
              <div className="text-right">
                <span className="text-ink-sub">차액 </span>
                <Diff value={t.diff} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
