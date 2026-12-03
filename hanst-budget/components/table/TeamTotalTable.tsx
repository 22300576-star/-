import type { TeamSummary } from '@/lib/calc';
import { num, pct } from '@/lib/format';
import { Money } from '../ui/Money';

export function TeamTotalTable({ teams, showActual }: { teams: TeamSummary[]; showActual: boolean }) {
  const sum = teams.reduce(
    (s, t) => ({
      allocation: s.allocation + t.allocation,
      planned: s.planned + t.planned,
      student: s.student + t.byFund.학생회비,
      nonStudent: s.nonStudent + t.byFund.비학생회비,
      actual: s.actual + t.actual,
    }),
    { allocation: 0, planned: 0, student: 0, nonStudent: 0, actual: 0 },
  );
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">팀별 총계</caption>
        <thead>
          <tr>
            <th className="th">팀</th>
            <th className="th text-right">배정 예산</th>
            <th className="th text-right">항목 편성</th>
            {showActual && <th className="th text-right">학생회비</th>}
            {showActual && <th className="th text-right">비학생회비</th>}
            {showActual && <th className="th text-right">결산 전체</th>}
            {showActual && <th className="th text-right">결산률</th>}
          </tr>
        </thead>
        <tbody>
          {teams.map((t) => (
            <tr key={t.teamId}>
              <td className="td">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                  {t.name}
                </span>
              </td>
              <td className="td num text-right">{num(t.allocation)}</td>
              <td className="td text-right"><Money value={t.planned} /></td>
              {showActual && <td className="td text-right"><Money value={t.byFund.학생회비} /></td>}
              {showActual && <td className="td text-right"><Money value={t.byFund.비학생회비} /></td>}
              {showActual && <td className="td text-right"><Money value={t.actual} className="font-bold" /></td>}
              {showActual && <td className={`td num text-right font-semibold ${t.rate > 100 ? 'text-over' : ''}`}>{pct(t.rate)}</td>}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-slate-100 font-bold">
            <td className="border-t-2 border-slate-300 px-3 py-3">총계</td>
            <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{num(sum.allocation)}</td>
            <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{num(sum.planned)}</td>
            {showActual && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{num(sum.student)}</td>}
            {showActual && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{num(sum.nonStudent)}</td>}
            {showActual && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{num(sum.actual)}</td>}
            {showActual && <td className="num border-t-2 border-slate-300 px-3 py-3 text-right">{pct(sum.allocation ? (sum.actual / sum.allocation) * 100 : 0)}</td>}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
