import { Fragment } from 'react';
import { ledgerExpense, ledgerIncome, type LedgerSection } from '@/lib/calc';
import { num, pct } from '@/lib/format';
import type { BudgetItem, IncomeItem, Stage } from '@/lib/types';
import { Money } from '../ui/Money';

function Section({ title, section, settle }: { title: string; section: LedgerSection; settle: boolean }) {
  const cols = settle ? 9 : 7;
  return (
    <section>
      <div className="mb-2 flex items-end justify-between">
        <h3 className="section-title">{title}</h3>
        <span className="num text-sm font-bold text-ink">{section.total.total ? `${num(section.total.total)}원` : '—원'}</span>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[880px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="th sticky left-0 z-[1] w-28">장</th>
              <th className="th w-32">관</th>
              <th className="th">항</th>
              {settle && <th className="th text-right">확정 예산</th>}
              <th className="th text-right">학생회비</th>
              <th className="th text-right">비학생회비</th>
              <th className="th text-right">전체</th>
              {settle && <th className="th text-right">결산률</th>}
              <th className="th">산출근거</th>
            </tr>
          </thead>
          <tbody>
            {section.jangs.length === 0 && (
              <tr><td className="td py-8 text-center text-ink-sub" colSpan={cols}>내역이 없습니다.</td></tr>
            )}
            {section.jangs.map((j) => {
              const jangRows = j.gwans.reduce((s, g) => s + g.lines.length + 1, 0);
              return j.gwans.map((g, gi) => (
                <Fragment key={`${j.jang}-${g.gwan}`}>
                  {g.lines.map((l, li) => (
                    <tr key={`${j.jang}-${g.gwan}-${l.key}`}>
                      {gi === 0 && li === 0 && (
                        <td rowSpan={jangRows} className="td sticky left-0 z-[1] border-r border-line bg-white align-top font-semibold">{j.jang}</td>
                      )}
                      {li === 0 && <td rowSpan={g.lines.length + 1} className="td border-r border-line align-top font-medium">{g.gwan}</td>}
                      <td className="td">
                        <div className="font-medium">{l.hang}</div>
                        {l.description && <div className="max-w-[220px] truncate text-xs text-ink-mute" title={l.description}>{l.description}</div>}
                      </td>
                      {settle && <td className="td num text-right text-ink-mute">{num(l.confirmed)}</td>}
                      <td className="td text-right"><Money value={l.student} /></td>
                      <td className="td text-right"><Money value={l.nonStudent} /></td>
                      <td className="td text-right"><Money value={l.total} className="font-bold" /></td>
                      {settle && <td className="td num text-right text-xs text-ink-sub">{l.total ? pct((l.total / (l.confirmed || 1)) * 100) : '—'}</td>}
                      <td className="td max-w-[320px] text-xs text-ink-sub">
                        {l.basis ? (
                          <>
                            <div className="line-clamp-2">{l.basis}</div>
                            <div className="num text-ink-mute">합계 {num(l.total)}원</div>
                          </>
                        ) : (
                          <span className="text-ink-mute">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr key={`${j.jang}-${g.gwan}-sub`} className="bg-slate-50 font-bold">
                    <td className="td">부분계</td>
                    {settle && <td className="td num text-right text-ink-mute">{num(g.subtotal.confirmed)}</td>}
                    <td className="td text-right"><Money value={g.subtotal.student} /></td>
                    <td className="td text-right"><Money value={g.subtotal.nonStudent} /></td>
                    <td className="td text-right"><Money value={g.subtotal.total} /></td>
                    {settle && <td className="td num text-right text-xs">{g.subtotal.total ? pct((g.subtotal.total / (g.subtotal.confirmed || 1)) * 100) : '—'}</td>}
                    <td className="td" />
                  </tr>
                </Fragment>
              ));
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold">
              <td className="sticky left-0 border-t-2 border-slate-300 bg-slate-100 px-3 py-3" colSpan={3}>총계</td>
              {settle && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right text-ink-sub">{num(section.total.confirmed)}</td>}
              <td className="border-t-2 border-slate-300 px-3 py-3 text-right"><Money value={section.total.student} /></td>
              <td className="border-t-2 border-slate-300 px-3 py-3 text-right"><Money value={section.total.nonStudent} /></td>
              <td className="border-t-2 border-slate-300 px-3 py-3 text-right"><Money value={section.total.total} /></td>
              {settle && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right text-xs">{section.total.total ? pct((section.total.total / (section.total.confirmed || 1)) * 100) : '—'}</td>}
              <td className="border-t-2 border-slate-300" />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export function LedgerView({ incomes, items, stage, showIncome = true }: { incomes: IncomeItem[]; items: BudgetItem[]; stage: Stage; showIncome?: boolean }) {
  const settle = stage === '결산안';
  const mode = settle ? 'actual' : 'budget';
  return (
    <div className="flex flex-col gap-6">
      {showIncome && <Section title="수입" section={ledgerIncome(incomes, mode)} settle={settle} />}
      <Section title="지출" section={ledgerExpense(items, mode)} settle={settle} />
    </div>
  );
}
