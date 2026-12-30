'use client';

import { AlertCircle, AlertTriangle, BookOpen, CheckCircle2, CloudOff, Info, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES } from '@/lib/request/constants';
import type { Issue, Totals } from '@/lib/request/calc';
import { num } from '@/lib/format';
import type { TeamInfo } from '@/lib/request/types';
import type { SyncStatus } from '@/lib/request/useBudget';

/** 저장 상태 표시 (남색 카드 위) */
export function SyncBadge({ status, error, pending }: { status: SyncStatus; error: string | null; pending: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 20000);
    return () => clearInterval(id);
  }, []);
  const map: Record<SyncStatus, { icon: ReactNode; text: string; cls: string }> = {
    loading: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: '불러오는 중', cls: 'text-brand-100/70' },
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: '저장 중…', cls: 'text-brand-100/80' },
    saved: { icon: <span className="h-2 w-2 rounded-full bg-petal" />, text: '모두 저장됨', cls: 'text-brand-100/70' },
    offline: {
      icon: <CloudOff className="h-3.5 w-3.5" />,
      text: pending ? `연결 끊김 · 고친 ${pending}건은 이 브라우저에 보관 중` : '연결 끊김 · 다시 연결하는 중',
      cls: 'text-amber-200',
    },
  };
  const s = map[status];
  return (
    <span role="status" title={error ?? undefined} className={`inline-flex items-center gap-1.5 px-1 text-sm ${s.cls}`}>
      {s.icon}
      {s.text}
    </span>
  );
}

/** 남색 카드 위 입력칸 (작성자·연락처) */
export function NightInput({
  label, value, onCommit, star, placeholder, disabled, width = 'w-40', inputMode,
}: {
  label: string;
  value: string;
  onCommit: (v: string) => void;
  star?: boolean;
  placeholder?: string;
  disabled?: boolean;
  width?: string;
  inputMode?: 'tel' | 'text';
}) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-brand-100/70">
      <span>
        {label}
        {star && <span className="ml-0.5 text-petal-300">★</span>}
      </span>
      <input
        className={`${width} min-w-0 rounded-lg border border-white/15 bg-[#262B4D] px-3 py-2 text-sm font-semibold text-brand-100 placeholder:font-normal placeholder:text-brand-100/40 focus:border-petal focus:outline-none focus:ring-2 focus:ring-petal/30 disabled:opacity-60`}
        value={draft}
        placeholder={placeholder}
        disabled={disabled}
        inputMode={inputMode}
        maxLength={60}
        onFocus={() => (focused.current = true)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          focused.current = false;
          const v = draft.trim();
          if (v !== value) onCommit(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
          if (e.key === 'Escape') setDraft(value);
        }}
      />
    </label>
  );
}

/** 남색 카드 위 금액 칸 4개: 요청 총액 · 선결제 필수 · 후결제 가능 · 확인 중·미입력 (양식 5행) */
export function StatTiles({ totals, totalLabel = '요청 총액' }: { totals: Totals; totalLabel?: string }) {
  const tiles: [string, number, string?][] = [
    [totalLabel, totals.total, `${totals.count}건`],
    ['선결제 필수', totals.prepay],
    ['후결제 가능', totals.postpay],
    ['확인 중·미입력', totals.pending],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {tiles.map(([label, v, sub], i) => (
        <div key={label} className={`rounded-xl px-3.5 py-2.5 ${i === 0 ? 'bg-[#2F3557] ring-1 ring-inset ring-petal/40' : 'bg-[#252A4C]'}`}>
          <dt className="flex items-baseline justify-between gap-2 text-xs font-semibold text-brand-100/70">
            {label}
            {sub && <span className="num font-medium text-petal-300">{sub}</span>}
          </dt>
          <dd className={`num mt-0.5 font-display text-xl leading-tight sm:text-2xl ${i === 0 ? 'text-[#F9D7E7]' : 'text-brand-100'}`}>
            {num(v)}
            <span className="ml-0.5 text-sm text-brand-100/60">원</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
export function shortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StatusChip({ info, count, onNight = false }: { info: TeamInfo; count: number; onNight?: boolean }) {
  const submitted = info.status === 'submitted';
  const label = submitted ? `제출 완료 · ${shortTime(info.submittedAt)}` : count ? '작성 중' : '작성 전';
  const cls = submitted
    ? onNight
      ? 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/30'
      : 'bg-emerald-50 text-emerald-700 ring-emerald-100'
    : count
      ? onNight
        ? 'bg-petal/15 text-petal-200 ring-petal/30'
        : 'bg-petal-50 text-petal-600 ring-petal-200'
      : onNight
        ? 'bg-white/5 text-brand-100/70 ring-white/15'
        : 'bg-slate-100 text-ink-sub ring-line';
  return (
    <span className={`num inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${cls}`}>
      {submitted && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
      {label}
    </span>
  );
}

/** 설정 시트의 분류 기준 */
export function CategoryGuide() {
  return (
    <section className="card p-4" aria-labelledby="cat-guide">
      <h2 id="cat-guide" className="flex items-center gap-2 text-base font-bold text-ink">
        <BookOpen className="h-4 w-4" /> 분류 기준
      </h2>
      <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-1">
        {CATEGORIES.map((c) => (
          <div key={c.name} className="flex gap-2">
            <dt className="w-[5.5rem] shrink-0 font-semibold text-ink">{c.name}</dt>
            <dd className="text-ink-sub">{c.rule}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const LEVEL: Record<Issue['level'], { icon: ReactNode; cls: string }> = {
  error: { icon: <AlertCircle className="h-4 w-4 shrink-0 text-over" />, cls: 'text-over' },
  warn: { icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />, cls: 'text-ink' },
  info: { icon: <Info className="h-4 w-4 shrink-0 text-ink-mute" />, cls: 'text-ink-sub' },
};

/** 제출 전 검사 목록. 줄을 누르면 표의 그 줄로 */
export function IssueList({ issues, onJump, limit }: { issues: Issue[]; onJump?: (itemId: string) => void; limit?: number }) {
  const [all, setAll] = useState(false);
  const order = { error: 0, warn: 1, info: 2 };
  const sorted = [...issues].sort((a, b) => order[a.level] - order[b.level]);
  const shown = limit && !all ? sorted.slice(0, limit) : sorted;
  if (!issues.length)
    return (
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4" /> 빠진 칸이 없습니다
      </p>
    );
  return (
    <div>
      <ul className="flex flex-col gap-1.5">
        {shown.map((x, i) => (
          <li key={`${x.itemId ?? x.team ?? ''}-${i}`} className="flex items-start gap-2 text-sm">
            <span className="mt-0.5">{LEVEL[x.level].icon}</span>
            {x.itemId && onJump ? (
              <button type="button" className={`text-left hover:underline ${LEVEL[x.level].cls}`} onClick={() => onJump(x.itemId as string)}>
                {x.text}
              </button>
            ) : (
              <span className={LEVEL[x.level].cls}>{x.text}</span>
            )}
          </li>
        ))}
      </ul>
      {limit && sorted.length > limit && (
        <button type="button" className="btn-ghost mt-1 min-h-[32px] px-2 text-xs" onClick={() => setAll((v) => !v)}>
          {all ? '접기' : `${sorted.length - limit}개 더 보기`}
        </button>
      )}
    </div>
  );
}

export const issueCounts = (issues: Issue[]) => ({
  error: issues.filter((i) => i.level === 'error').length,
  warn: issues.filter((i) => i.level === 'warn').length,
  info: issues.filter((i) => i.level === 'info').length,
});
