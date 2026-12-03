'use client';

import { Wand2 } from 'lucide-react';
import { kpiOf, teamSummaries } from '@/lib/calc';
import { num } from '@/lib/format';
import type { TeamId } from '@/lib/types';
import { AmountCell } from '../cells';
import type { StepProps } from './types';

export function AllocStep({ doc, act, goto }: StepProps) {
  const teams = teamSummaries(doc);
  const kpi = kpiOf(doc);
  const unassigned = kpi.incomeTotal - kpi.totalBudget;
  const plannedTotal = teams.reduce((s, t) => s + t.planned, 0);

  const setOne = (teamId: TeamId, amount: number) =>
    act.setAllocations(doc.allocations.map((a) => (a.teamId === teamId ? { ...a, amount } : a)));

  const fillFromPlan = () => act.setAllocations(teams.map((t) => ({ teamId: t.teamId, amount: t.planned })));

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">팀별 배정 예산</h2>
          <p className="mt-1 text-sm text-ink-sub">
            팀별로 쓸 수 있는 한도를 정합니다. 팀 편성을 먼저 했다면 &lsquo;편성 합계로 채우기&rsquo;로 한 번에 맞출 수 있습니다.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={fillFromPlan} disabled={plannedTotal === 0}>
          <Wand2 className="h-4 w-4" /> 편성 합계로 채우기
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:text-sm">
        <div>
          <dt className="text-ink-sub">수입 총계</dt>
          <dd className="num mt-0.5 font-bold">{num(kpi.incomeTotal)}원</dd>
        </div>
        <div>
          <dt className="text-ink-sub">배정 합계</dt>
          <dd className="num mt-0.5 font-bold">{num(kpi.totalBudget)}원</dd>
        </div>
        <div>
          <dt className="text-ink-sub">미배정 잔액</dt>
          <dd className={`num mt-0.5 font-bold ${unassigned < 0 ? 'text-over' : 'text-save'}`}>{num(unassigned)}원</dd>
        </div>
      </dl>
      {kpi.incomeTotal === 0 && (
        <p className="mt-2 text-sm text-ink-sub">
          수입이 아직 없습니다. <button type="button" className="font-semibold text-brand underline" onClick={() => goto('income')}>수입부터 입력</button>하면 미배정 잔액을 함께 볼 수 있습니다.
        </p>
      )}
      {unassigned < 0 && <p className="mt-2 text-sm font-semibold text-over" role="alert">배정 합계가 수입 총계를 {num(-unassigned)}원 넘습니다.</p>}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="th">팀</th>
              <th className="th w-44 text-right">배정 예산(원)</th>
              <th className="th text-right">항목 편성 합계</th>
              <th className="th text-right">배정 − 편성</th>
              <th className="th w-24" />
            </tr>
          </thead>
          <tbody>
            {teams.map((t, row) => {
              const gap = t.allocation - t.planned;
              return (
                <tr key={t.teamId}>
                  <td className="td">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                      {t.name}
                    </span>
                    <span className="ml-2 text-xs text-ink-sub">항목 {t.count}건</span>
                  </td>
                  <td className="td p-1">
                    <AmountCell grid="alloc" row={row} col="amount" label={`${t.name} 배정 예산`} value={t.allocation} onCommit={(v) => setOne(t.teamId, v ?? 0)} />
                  </td>
                  <td className="td num text-right text-ink-sub">{num(t.planned)}</td>
                  <td className={`td num text-right font-semibold ${gap < 0 ? 'text-over' : 'text-ink-sub'}`}>{gap < 0 ? `−${num(-gap)}` : num(gap)}</td>
                  <td className="td text-right">
                    <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => goto('plan', { team: t.teamId })}>편성하기 →</button>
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
