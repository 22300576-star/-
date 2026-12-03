'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { auditDocument, kpiOf } from '@/lib/calc';
import { num } from '@/lib/format';
import { isTeamId } from '@/lib/teams';
import type { BudgetDocument, TeamId } from '@/lib/types';
import { AllocStep } from './steps/AllocStep';
import { IncomeStep } from './steps/IncomeStep';
import { InfoStep } from './steps/InfoStep';
import { PlanStep } from './steps/PlanStep';
import { ReviewStep } from './steps/ReviewStep';
import { SettleStep } from './steps/SettleStep';
import type { Actions, StepId, StepProps } from './steps/types';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'info', label: '기본 정보' },
  { id: 'income', label: '수입' },
  { id: 'alloc', label: '팀 배정' },
  { id: 'plan', label: '예산 편성' },
  { id: 'settle', label: '집행·정산' },
  { id: 'review', label: '검토·공개' },
];

function stepStatus(doc: BudgetDocument, id: StepId): { text: string; done: boolean } {
  const kpi = kpiOf(doc);
  switch (id) {
    case 'info':
      return { text: doc.meta.orgName, done: !!doc.meta.title && !!doc.meta.orgName };
    case 'income':
      return { text: doc.incomes.length ? `${doc.incomes.length}건 · ${num(kpi.incomeTotal)}원` : '미입력', done: doc.incomes.length > 0 };
    case 'alloc':
      return { text: kpi.totalBudget ? `${num(kpi.totalBudget)}원` : '미입력', done: kpi.totalBudget > 0 && kpi.totalBudget <= kpi.incomeTotal };
    case 'plan': {
      const teams = new Set(doc.items.map((i) => i.teamId)).size;
      return { text: doc.items.length ? `${doc.items.length}건 · ${teams}/6팀` : '미입력', done: teams === 6 };
    }
    case 'settle': {
      const ex = doc.items.filter((i) => i.actualAmount !== null).length;
      return { text: doc.items.length ? `${ex}/${doc.items.length} 기록` : '—', done: doc.items.length > 0 && ex === doc.items.length };
    }
    case 'review': {
      const n = auditDocument(doc).length;
      return { text: n ? `검사 ${n}건` : '이상 없음', done: n === 0 && doc.items.length > 0 };
    }
  }
}

function readStep(): { step: StepId; team: TeamId } {
  const p = new URLSearchParams(window.location.search);
  const s = p.get('step');
  const t = p.get('team');
  return { step: STEPS.some((x) => x.id === s) ? (s as StepId) : 'info', team: isTeamId(t) ? t : 'hq' };
}

export function Workspace({ doc, act, header }: { doc: BudgetDocument; act: Actions; header: ReactNode }) {
  const [step, setStep] = useState<StepId>('info');
  const [team, setTeam] = useState<TeamId>('hq');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = readStep();
    // 처음 들어왔고 이미 작성 중이면 수입/편성 단계부터 보여 준다
    const hasQuery = new URLSearchParams(window.location.search).has('step');
    setStep(hasQuery ? s.step : doc.items.length ? 'plan' : doc.incomes.length ? 'alloc' : 'info');
    setTeam(s.team);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams(window.location.search);
    p.set('step', step);
    if (step === 'plan') p.set('team', team);
    else p.delete('team');
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${p.toString()}`);
  }, [step, team, ready]);

  const goto: StepProps['goto'] = useCallback((s, opts) => {
    setStep(s);
    if (opts?.team) setTeam(opts.team);
    setHighlightId(null);
    if (opts?.highlight) setTimeout(() => setHighlightId(opts.highlight ?? null), 30);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const kpi = kpiOf(doc);
  const planned = doc.items.reduce((s, i) => s + (i.revisedAmount ?? i.budgetAmount), 0);
  const idx = STEPS.findIndex((s) => s.id === step);
  const props: StepProps = { doc, act, goto, team, setTeam, highlightId };

  return (
    <main className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 sm:px-6 lg:py-8">
      {header}

      <dl className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-white p-3 text-xs sm:grid-cols-4 sm:text-sm" aria-label="작성 현황">
        <div><dt className="text-ink-sub">수입 총계</dt><dd className="num font-bold">{num(kpi.incomeTotal)}원</dd></div>
        <div><dt className="text-ink-sub">팀 배정 합계</dt><dd className={`num font-bold ${kpi.totalBudget > kpi.incomeTotal ? 'text-over' : ''}`}>{num(kpi.totalBudget)}원</dd></div>
        <div><dt className="text-ink-sub">항목 편성 합계</dt><dd className="num font-bold">{num(planned)}원</dd></div>
        <div><dt className="text-ink-sub">집행액</dt><dd className="num font-bold">{num(kpi.totalActual)}원</dd></div>
      </dl>

      <nav aria-label="작성 단계" className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ol className="flex min-w-max gap-1.5 sm:grid sm:min-w-0 sm:grid-cols-6">
          {STEPS.map((s, i) => {
            const st = stepStatus(doc, s.id);
            const active = s.id === step;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => goto(s.id)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    active ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand/40'
                  }`}
                >
                  <span
                    className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      active ? 'bg-white text-brand' : st.done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-ink-sub'
                    }`}
                  >
                    {st.done && !active ? '✓' : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{s.label}</span>
                    <span className={`num block truncate text-[11px] ${active ? 'text-white/80' : 'text-ink-sub'}`}>{st.text}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 'info' && <InfoStep {...props} />}
      {step === 'income' && <IncomeStep {...props} />}
      {step === 'alloc' && <AllocStep {...props} />}
      {step === 'plan' && <PlanStep {...props} />}
      {step === 'settle' && <SettleStep {...props} />}
      {step === 'review' && <ReviewStep {...props} />}

      <div className="flex items-center justify-between border-t border-line pt-4">
        {idx > 0 ? (
          <button type="button" className="btn-secondary" onClick={() => goto(STEPS[idx - 1].id)}>
            <ChevronLeft className="h-4 w-4" /> {STEPS[idx - 1].label}
          </button>
        ) : <span />}
        {idx < STEPS.length - 1 && (
          <button type="button" className="btn-primary" onClick={() => goto(STEPS[idx + 1].id)}>
            다음: {STEPS[idx + 1].label} <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </main>
  );
}
