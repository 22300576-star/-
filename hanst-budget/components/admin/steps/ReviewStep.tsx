'use client';

import { CheckCircle2, Circle, ExternalLink } from 'lucide-react';
import { auditDocument, kpiOf } from '@/lib/calc';
import { DEFAULT_SHARE_ID } from '@/lib/budgetStore';
import { KpiCards } from '../../dashboard/KpiCards';
import { ShareLinkBar } from '../../layout/ShareLinkBar';
import { AuditPanel } from '../../summary/AuditPanel';
import { FundSummaryTable } from '../../summary/FundSummaryTable';
import type { StepId, StepProps } from './types';

export function ReviewStep({ doc, act, goto }: StepProps) {
  const kpi = kpiOf(doc);
  const issues = auditDocument(doc);
  const executed = doc.items.filter((i) => i.actualAmount !== null).length;
  const checks: { label: string; ok: boolean; step: StepId }[] = [
    { label: '수입을 1건 이상 입력했습니다', ok: doc.incomes.length > 0, step: 'income' },
    { label: '팀별 배정 합계가 수입 총계 안에 있습니다', ok: kpi.totalBudget > 0 && kpi.totalBudget <= kpi.incomeTotal, step: 'alloc' },
    { label: '6개 팀 모두 예산 항목이 있습니다', ok: new Set(doc.items.map((i) => i.teamId)).size === 6, step: 'plan' },
    { label: '모든 항목의 집행(결산액)을 기록했습니다', ok: doc.items.length > 0 && executed === doc.items.length, step: 'settle' },
    { label: '검사에서 걸리는 것이 없습니다', ok: issues.length === 0, step: 'review' },
  ];

  const jump = (itemId: string) => {
    const it = doc.items.find((i) => i.id === itemId);
    if (!it) return;
    const incomplete = !it.hang || !it.name.trim() || it.unitPrice <= 0;
    if (incomplete) goto('plan', { team: it.teamId, highlight: it.id });
    else goto('settle', { highlight: it.id });
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="card p-4 sm:p-5">
        <h2 className="section-title">공개 전 확인</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="inline-flex items-center gap-2">
                {c.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden /> : <Circle className="h-5 w-5 text-ink-mute" aria-hidden />}
                <span className={c.ok ? 'text-ink' : 'text-ink-sub'}>{c.label}</span>
                <span className="sr-only">{c.ok ? '완료' : '미완료'}</span>
              </span>
              {!c.ok && c.step !== 'review' && (
                <button type="button" className="shrink-0 text-xs font-semibold text-brand hover:underline" onClick={() => goto(c.step)}>
                  하러 가기 →
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <AuditPanel issues={issues} onJump={jump} />

      <KpiCards kpi={kpi} stage="결산안" />
      <FundSummaryTable doc={doc} stage="결산안" />

      <ShareLinkBar doc={doc} onToast={act.toast} onCreate={act.createShareLink} />
      <a href={`/s/${DEFAULT_SHARE_ID}`} target="_blank" rel="noreferrer" className="btn-secondary self-start">
        <ExternalLink className="h-4 w-4" /> 공개 페이지 미리보기
      </a>
    </div>
  );
}
