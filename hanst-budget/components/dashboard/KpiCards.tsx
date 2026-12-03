import { Wallet, Receipt, PiggyBank, Gauge } from 'lucide-react';
import type { Kpi } from '@/lib/calc';
import { num, pct } from '@/lib/format';
import type { Stage } from '@/lib/types';
import { ProgressBar } from '../ui/ProgressBar';

export function KpiCards({ kpi, stage }: { kpi: Kpi; stage: Stage }) {
  const showActual = stage === '결산안';
  const cards = [
    {
      label: '총 편성 예산',
      value: kpi.totalBudget,
      Icon: Wallet,
      hint: `수입 총계 ${num(kpi.incomeTotal)}원 (이월금 ${num(kpi.carryOver)}원 포함)`,
      tone: 'text-ink',
    },
    { label: '총 집행액(결산)', value: kpi.totalActual, Icon: Receipt, hint: '영수증 기준 실제 지출 합계', tone: 'text-ink', hidden: !showActual },
    {
      label: '잔여 예산',
      value: kpi.remaining,
      Icon: PiggyBank,
      hint: '편성 예산 − 집행액',
      tone: kpi.remaining < 0 ? 'text-over' : 'text-save',
      hidden: !showActual,
    },
  ];
  return (
    <section aria-label="총괄 요약" className="grid grid-cols-2 gap-3 lg:grid-cols-4 print-grid-4">
      {cards.filter((c) => !c.hidden).map(({ label, value, Icon, hint, tone }) => (
        <div key={label} className="card avoid-break flex flex-col gap-2 p-4 sm:p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-ink-sub">
            {label}
            <Icon className="h-4 w-4 text-ink-mute" aria-hidden />
          </div>
          <div className={`num text-xl font-bold sm:text-2xl ${tone}`}>
            {num(value)}
            <span className="ml-0.5 text-base font-semibold">원</span>
          </div>
          <p className="text-xs leading-snug text-ink-sub">{hint}</p>
        </div>
      ))}
      {showActual && (
        <div className="card avoid-break flex flex-col gap-2 p-4 sm:p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-ink-sub">
            전체 집행률
            <Gauge className="h-4 w-4 text-ink-mute" aria-hidden />
          </div>
          <div className={`num text-xl font-bold sm:text-2xl ${kpi.rate > 100 ? 'text-over' : 'text-brand'}`}>{pct(kpi.rate)}</div>
          <ProgressBar value={kpi.rate} label="전체 집행률" />
        </div>
      )}
    </section>
  );
}
