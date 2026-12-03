'use client';

import { Search, X, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TEAMS } from '@/lib/teams';
import { ITEM_STATUSES, type ItemFilter, type ItemStatus, type TeamId } from '@/lib/types';

interface Props {
  filter: ItemFilter;
  onChange: (f: ItemFilter) => void;
  teamCounts: Record<TeamId, number>;
  totalCount: number;
  statusCounts: Record<ItemStatus, number>;
  totalTabActive?: boolean;
  onTotalTab?: () => void;
}

export function FilterBar({ filter, onChange, teamCounts, totalCount, statusCounts, totalTabActive, onTotalTab }: Props) {
  const [q, setQ] = useState(filter.query);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => setQ(filter.query), [filter.query]);
  useEffect(() => {
    if (q === filter.query) return;
    const t = setTimeout(() => onChange({ ...filter, query: q }), 150);
    return () => clearTimeout(t);
  }, [q, filter, onChange]);

  useEffect(() => {
    const el = scrollerRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [filter.team, totalTabActive]);

  const setTeam = (team: TeamId | 'all') => onChange({ ...filter, team });
  const toggleStatus = (s: ItemStatus) =>
    onChange({ ...filter, statuses: filter.statuses.includes(s) ? filter.statuses.filter((x) => x !== s) : [...filter.statuses, s] });
  const dirty = filter.team !== 'all' || filter.statuses.length > 0 || filter.query !== '';

  return (
    <div className="no-print flex flex-col gap-3">
      <div ref={scrollerRef} className="scrollbar-none -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="toolbar" aria-label="팀 선택">
        <button
          type="button"
          aria-pressed={!totalTabActive && filter.team === 'all'}
          onClick={() => setTeam('all')}
          className={`chip snap-start ${!totalTabActive && filter.team === 'all' ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:bg-slate-50'}`}
        >
          전체 <span className="num opacity-70">{totalCount}</span>
        </button>
        {TEAMS.map((t) => {
          const active = !totalTabActive && filter.team === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTeam(t.id)}
              className={`chip snap-start ${active ? 'text-white' : 'border-line bg-white text-ink hover:bg-slate-50'}`}
              style={active ? { backgroundColor: t.color, borderColor: t.color } : undefined}
            >
              {!active && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />}
              {t.name} <span className="num opacity-70">{teamCounts[t.id]}</span>
            </button>
          );
        })}
        {onTotalTab && (
          <button
            type="button"
            aria-pressed={!!totalTabActive}
            onClick={onTotalTab}
            className={`chip snap-start ${totalTabActive ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:bg-slate-50'}`}
          >
            총계
          </button>
        )}
      </div>
      {!totalTabActive && (
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="정산 상태 필터">
            <button
              type="button"
              aria-pressed={filter.statuses.length === 0}
              onClick={() => onChange({ ...filter, statuses: [] })}
              className={`chip min-h-[32px] px-2.5 text-xs ${filter.statuses.length === 0 ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub'}`}
            >
              상태 전체
            </button>
            {ITEM_STATUSES.map((s) => {
              const on = filter.statuses.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleStatus(s)}
                  className={`chip min-h-[32px] px-2.5 text-xs ${on ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub hover:text-ink'}`}
                >
                  {s} <span className="num opacity-70">{statusCounts[s]}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <label className="relative block flex-1 lg:w-72 lg:flex-none">
              <span className="sr-only">항목 검색</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="항목명·거래처·사유 검색"
                className="input pl-9 pr-9"
              />
              {q && (
                <button type="button" onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-mute hover:text-ink" aria-label="검색어 지우기">
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            {dirty && (
              <button type="button" className="btn-ghost shrink-0" onClick={() => onChange({ team: 'all', statuses: [], query: '' })}>
                <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">필터 초기화</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
