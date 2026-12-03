'use client';

import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { kpiOf, teamSummaries } from '@/lib/calc';
import { num } from '@/lib/format';
import type { BudgetDocument, IncomeItem } from '@/lib/types';
import { Money } from '../ui/Money';

interface Props {
  doc: BudgetDocument;
  onAddIncome: () => void;
  onEditIncome: (i: IncomeItem) => void;
  onDeleteIncome: (i: IncomeItem) => void;
  onEditAllocation: () => void;
}

export function IncomeAllocationPanel({ doc, onAddIncome, onEditIncome, onDeleteIncome, onEditAllocation }: Props) {
  const kpi = kpiOf(doc);
  const teams = teamSummaries(doc);
  const unassigned = kpi.incomeTotal - kpi.totalBudget;
  const actualIncome = doc.incomes.reduce((s, i) => s + (i.actualAmount ?? 0), 0);

  return (
    <section aria-labelledby="income-title" className="no-print grid gap-4 xl:grid-cols-[1.4fr_1fr]">
      <div className="card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="income-title" className="section-title flex items-center gap-2"><Wallet className="h-5 w-5 text-brand" aria-hidden /> 수입 (재원)</h2>
          <button type="button" className="btn-secondary" onClick={onAddIncome}><Plus className="h-4 w-4" /> 수입 추가</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="th">관</th>
                <th className="th">항목명</th>
                <th className="th">재원</th>
                <th className="th text-right">예산</th>
                <th className="th text-right">결산</th>
                <th className="th">산출근거</th>
                <th className="th text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {doc.incomes.map((i) => (
                <tr key={i.id} className="hover:bg-slate-50">
                  <td className="td whitespace-nowrap font-medium">{i.gwan}</td>
                  <td className="td">
                    <div className="font-semibold">{i.name}</div>
                    {i.note && <div className="text-xs text-ink-sub">{i.note}</div>}
                  </td>
                  <td className="td whitespace-nowrap text-xs text-ink-sub">{i.fund}</td>
                  <td className="td text-right"><Money value={i.amount} /></td>
                  <td className="td text-right"><Money value={i.actualAmount} /></td>
                  <td className="td text-xs text-ink-sub">{i.basis || '—'}</td>
                  <td className="td whitespace-nowrap text-center">
                    <button type="button" className="btn-icon h-9 w-9" aria-label={`${i.name} 수정`} onClick={() => onEditIncome(i)}><Pencil className="h-4 w-4" /></button>
                    <button type="button" className="btn-icon h-9 w-9 hover:text-over" aria-label={`${i.name} 삭제`} onClick={() => onDeleteIncome(i)}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold">
                <td className="border-t-2 border-slate-300 px-3 py-2.5" colSpan={3}>수입 총계 <span className="text-xs font-normal text-ink-sub">(이월금 {num(kpi.carryOver)}원 포함)</span></td>
                <td className="num border-t-2 border-slate-300 px-3 py-2.5 text-right">{num(kpi.incomeTotal)}</td>
                <td className="num border-t-2 border-slate-300 px-3 py-2.5 text-right">{num(actualIncome)}</td>
                <td className="border-t-2 border-slate-300" colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">팀별 배정 예산</h2>
          <button type="button" className="btn-secondary" onClick={onEditAllocation}><Pencil className="h-4 w-4" /> 배정 수정</button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-sub">
              <th className="pb-2">팀</th>
              <th className="pb-2 text-right">배정</th>
              <th className="pb-2 text-right">편성 합계</th>
              <th className="pb-2 text-right">차이</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => {
              const gap = t.allocation - t.planned;
              return (
                <tr key={t.teamId} className="border-t border-line">
                  <td className="py-2">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                      {t.name}
                    </span>
                  </td>
                  <td className="num py-2 text-right">{num(t.allocation)}</td>
                  <td className="num py-2 text-right text-ink-sub">{num(t.planned)}</td>
                  <td className={`num py-2 text-right font-semibold ${gap < 0 ? 'text-over' : 'text-ink-sub'}`}>{gap < 0 ? `−${num(-gap)}` : num(gap)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
          <div><dt className="text-ink-sub">배정 합계</dt><dd className="num mt-0.5 text-sm font-bold">{num(kpi.totalBudget)}</dd></div>
          <div><dt className="text-ink-sub">수입 총계</dt><dd className="num mt-0.5 text-sm font-bold">{num(kpi.incomeTotal)}</dd></div>
          <div><dt className="text-ink-sub">미배정 잔액</dt><dd className={`num mt-0.5 text-sm font-bold ${unassigned < 0 ? 'text-over' : 'text-save'}`}>{num(unassigned)}</dd></div>
        </dl>
        {unassigned < 0 && <p className="mt-2 text-sm font-semibold text-over" role="alert">배정 합계가 수입 총계를 넘습니다.</p>}
      </div>
    </section>
  );
}
