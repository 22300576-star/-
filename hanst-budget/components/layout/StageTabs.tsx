import type { Stage } from '@/lib/types';

const DESC: Record<Stage, string> = {
  예산안: '편성된 예산입니다.',
  결산안: '실제로 집행한 금액입니다. 영수증이 확인된 지출을 기준으로 합니다.',
};

export function StageTabs({ stage, onChange }: { stage: Stage; onChange: (s: Stage) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="no-print inline-flex gap-1.5" role="tablist" aria-label="단계">
        {(['예산안', '결산안'] as Stage[]).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={stage === s}
            onClick={() => onChange(s)}
            className={`chip ${stage === s ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub hover:text-ink'}`}
          >
            {s}
          </button>
        ))}
      </div>
      <span className="print-only text-sm font-bold">[{stage}]</span>
      <p className="text-sm text-ink-sub">{DESC[stage]}</p>
    </div>
  );
}
