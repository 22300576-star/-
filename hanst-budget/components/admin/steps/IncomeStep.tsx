'use client';

import { Plus, Trash2 } from 'lucide-react';
import { num } from '@/lib/format';
import { blankIncome } from '@/lib/items';
import { INCOME_TEMPLATES } from '@/lib/templates';
import { FUNDS, INCOME_GWANS, type IncomeGwan } from '@/lib/types';
import { AmountCell, focusCell, SelectCell, TextCell } from '../cells';
import type { StepProps } from './types';

const GRID = 'income';

export function IncomeStep({ doc, act }: StepProps) {
  const incomes = doc.incomes;
  const total = incomes.reduce((s, i) => s + i.amount, 0);
  const actualTotal = incomes.reduce((s, i) => s + (i.actualAmount ?? 0), 0);

  const add = async (gwan?: IncomeGwan, name?: string) => {
    const row = incomes.length;
    const ok = await act.saveIncome(blankIncome({ gwan, name }));
    if (ok) setTimeout(() => focusCell(GRID, row, name ? 'amount' : 'name'), 30);
  };

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">수입 (재원)</h2>
          <p className="mt-1 text-sm text-ink-sub">표에 바로 입력하세요. Enter를 누르면 아래 칸으로, 마지막 줄에서 Enter를 누르면 새 줄이 생깁니다.</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-sub">수입 총계</p>
          <p className="num text-xl font-bold text-ink">{num(total)}원</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="self-center text-xs font-semibold text-ink-sub">빠른 추가</span>
        {INCOME_TEMPLATES.map((t) => (
          <button key={t.name} type="button" className="chip min-h-[32px] border-dashed border-line bg-white px-2.5 text-xs text-ink-sub hover:border-brand hover:text-brand" onClick={() => add(t.gwan, t.name)}>
            <Plus className="h-3 w-3" /> {t.name}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="th w-36">관</th>
              <th className="th">항목명</th>
              <th className="th w-32">재원</th>
              <th className="th w-36 text-right">예산(원)</th>
              <th className="th w-36 text-right">결산·입금(원)</th>
              <th className="th">산출근거</th>
              <th className="th w-12" aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {incomes.length === 0 && (
              <tr>
                <td colSpan={7} className="td py-10 text-center text-ink-sub">
                  아직 수입이 없습니다. 위의 빠른 추가 버튼이나 아래 &lsquo;+ 줄 추가&rsquo;로 시작하세요.
                </td>
              </tr>
            )}
            {incomes.map((inc, row) => (
              <tr key={inc.id} className="group">
                <td className="td p-1">
                  <SelectCell grid={GRID} row={row} col="gwan" label="관" value={inc.gwan} options={INCOME_GWANS.map((g) => ({ value: g, label: g }))} onCommit={(gwan) => act.saveIncome({ ...inc, gwan })} />
                </td>
                <td className="td p-1">
                  <TextCell grid={GRID} row={row} col="name" label="항목명" value={inc.name} placeholder="예: 학교 지원금" onCommit={(name) => act.saveIncome({ ...inc, name })} />
                </td>
                <td className="td p-1">
                  <SelectCell grid={GRID} row={row} col="fund" label="재원" value={inc.fund} options={FUNDS.map((f) => ({ value: f, label: f }))} onCommit={(fund) => act.saveIncome({ ...inc, fund })} />
                </td>
                <td className="td p-1">
                  <AmountCell grid={GRID} row={row} col="amount" label="예산" value={inc.amount} onCommit={(v) => act.saveIncome({ ...inc, amount: v ?? 0 })} />
                </td>
                <td className="td p-1">
                  <AmountCell grid={GRID} row={row} col="actual" label="결산" nullable placeholder="미확정" value={inc.actualAmount} onCommit={(v) => act.saveIncome({ ...inc, actualAmount: v })} />
                </td>
                <td className="td p-1">
                  <TextCell grid={GRID} row={row} col="basis" label="산출근거" value={inc.basis} placeholder="예: 20,000원 × 280명" onCommit={(basis) => act.saveIncome({ ...inc, basis })} onLastRowEnter={() => add()} />
                </td>
                <td className="td p-1 text-center">
                  <button type="button" className="btn-icon h-9 w-9 hover:text-over" aria-label={`${inc.name || '수입'} 삭제`} onClick={() => act.deleteIncome(inc)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {incomes.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 font-bold">
                <td className="border-t-2 border-slate-300 px-3 py-2.5" colSpan={3}>합계 <span className="num text-xs font-normal text-ink-sub">{incomes.length}건</span></td>
                <td className="num border-t-2 border-slate-300 px-3 py-2.5 text-right">{num(total)}</td>
                <td className="num border-t-2 border-slate-300 px-3 py-2.5 text-right">{num(actualTotal)}</td>
                <td className="border-t-2 border-slate-300" colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <button type="button" className="btn-secondary mt-3" onClick={() => add()}>
        <Plus className="h-4 w-4" /> 줄 추가
      </button>
    </section>
  );
}
