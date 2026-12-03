import { fundSummary } from '@/lib/calc';
import { num } from '@/lib/format';
import type { BudgetDocument, Stage } from '@/lib/types';

export function FundSummaryTable({ doc, stage }: { doc: BudgetDocument; stage: Stage }) {
  const s = fundSummary(doc, stage === '결산안' ? 'actual' : 'budget');
  const rows: { label: string; v: { student: number; nonStudent: number; total: number }; strong?: boolean }[] = [
    { label: '수입', v: s.income },
    { label: '지출', v: s.expense },
    { label: '잔액(수입−지출)', v: s.balance, strong: true },
  ];
  const cell = (n: number) => (n === 0 ? <span className="text-ink-mute">—</span> : <span className={n < 0 ? 'text-over' : ''}>{num(n)}</span>);
  return (
    <section aria-labelledby="fund-summary" className="avoid-break">
      <h2 id="fund-summary" className="section-title mb-2">총괄</h2>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[420px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="th">구분</th>
              <th className="th text-right">학생회비</th>
              <th className="th text-right">비학생회비</th>
              <th className="th text-right">전체</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className={r.strong ? 'bg-slate-50' : ''}>
                <td className="td font-bold">{r.label}</td>
                <td className="td num text-right">{cell(r.v.student)}</td>
                <td className="td num text-right">{cell(r.v.nonStudent)}</td>
                <td className="td num text-right font-bold">{cell(r.v.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-sub">
        ※ 수입에는 이월금이 포함됩니다. {stage === '결산안' ? '결산 기준: 수입은 실제 입금액, 지출은 실제 집행액입니다.' : '예산 기준: 편성 수입과 확정 예산입니다.'}
      </p>
    </section>
  );
}
