'use client';

import { ShieldCheck, AlertTriangle } from 'lucide-react';
import type { AuditIssue } from '@/lib/calc';

const TONE: Record<AuditIssue['kind'], string> = {
  '입력 누락': 'bg-slate-100 text-slate-800 ring-slate-200',
  예산초과: 'bg-red-50 text-red-800 ring-red-100',
  '영수증 누락': 'bg-amber-50 text-amber-900 ring-amber-100',
  '팀 편성 초과': 'bg-red-50 text-red-800 ring-red-100',
  '배정 초과': 'bg-red-50 text-red-800 ring-red-100',
  '거래처 표기': 'bg-brand-50 text-brand ring-brand-100',
  '개인선결제 미정산': 'bg-amber-50 text-amber-900 ring-amber-100',
};

export function AuditPanel({ issues, onJump }: { issues: AuditIssue[]; onJump?: (itemId: string) => void }) {
  return (
    <section aria-labelledby="audit-title" className="card avoid-break p-4 sm:p-5">
      <h2 id="audit-title" className="flex items-center gap-2 text-base font-bold">
        {issues.length ? <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> : <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden />}
        검사 {issues.length}건
      </h2>
      {issues.length === 0 ? (
        <p className="mt-2 text-sm text-ink-sub">걸리는 것이 없습니다.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {issues.map((i, idx) => {
            const clickable = !!onJump && i.itemIds.length > 0;
            const body = (
              <>
                <p className="text-xs font-bold">{i.kind}</p>
                <p className="mt-0.5 text-sm text-ink">{i.message}</p>
                <p className="mt-0.5 text-xs opacity-80">{i.detail}</p>
              </>
            );
            return (
              <li key={`${i.kind}-${idx}`}>
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => onJump?.(i.itemIds[0])}
                    className={`w-full rounded-lg px-3 py-2.5 text-left ring-1 ring-inset transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${TONE[i.kind]}`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={`rounded-lg px-3 py-2.5 ring-1 ring-inset ${TONE[i.kind]}`}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
