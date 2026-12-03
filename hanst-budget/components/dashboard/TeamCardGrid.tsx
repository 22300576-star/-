import type { TeamSummary } from '@/lib/calc';
import { num, pct } from '@/lib/format';
import type { TeamId } from '@/lib/types';
import { ProgressBar } from '../ui/ProgressBar';

export function TeamCardGrid({
  teams, selected, onSelect, showActual,
}: { teams: TeamSummary[]; selected: TeamId | 'all'; onSelect?: (id: TeamId) => void; showActual: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print-grid-2">
      {teams.map((t) => {
        const active = selected === t.teamId;
        return (
          <button
            key={t.teamId}
            type="button"
            onClick={() => onSelect?.(t.teamId)}
            aria-pressed={active}
            className={`card avoid-break flex flex-col gap-3 p-4 text-left transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              active ? 'ring-2' : ''
            }`}
            style={active ? { borderColor: t.color, boxShadow: `0 0 0 2px ${t.color}` } : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                <span className="font-bold text-ink">{t.name}</span>
              </span>
              <span className="text-xs font-semibold text-ink-sub">항목 {t.count}건</span>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-ink-sub">배정 예산</dt>
                <dd className="num mt-0.5 text-sm font-bold text-ink">{num(t.allocation)}</dd>
              </div>
              <div>
                <dt className="text-ink-sub">집행액</dt>
                <dd className="num mt-0.5 text-sm font-bold text-ink">{showActual ? num(t.actual) : '—'}</dd>
              </div>
              <div>
                <dt className="text-ink-sub">잔액</dt>
                <dd className={`num mt-0.5 text-sm font-bold ${t.remaining < 0 ? 'text-over' : 'text-save'}`}>{showActual ? num(t.remaining) : '—'}</dd>
              </div>
            </dl>
            {showActual ? (
              <div className="flex items-center gap-2">
                <ProgressBar value={t.rate} color={t.color} label={`${t.name} 집행률`} />
                <span className="num w-12 shrink-0 text-right text-xs font-bold" style={{ color: t.rate > 100 ? '#DC2626' : t.color }}>{pct(t.rate)}</span>
              </div>
            ) : (
              <p className="num text-xs text-ink-sub">항목 편성 합계 {num(t.planned)}원</p>
            )}
          </button>
        );
      })}
    </div>
  );
}
