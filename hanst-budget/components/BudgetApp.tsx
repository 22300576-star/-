'use client';

import { Eye, PencilLine } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SHARE_ID } from '@/lib/budgetStore';
import { SheetEditor } from './editor/SheetEditor';
import { PublicView } from './PublicView';
import { SiteBar } from './brand/Brand';

type Mode = 'edit' | 'view';

function readState(): { mode: Mode; shareId: string; snapshot: boolean } {
  const p = new URLSearchParams(window.location.search);
  return {
    mode: p.get('mode') === 'view' ? 'view' : 'edit',
    shareId: p.get('s') || DEFAULT_SHARE_ID,
    snapshot: /[#&]d=/.test(window.location.hash),
  };
}

/** 단일 페이지: 작성 ↔ 보기 전환. 데이터 포함 공유 링크(#d=)로 열면 읽기 전용 */
export function BudgetApp() {
  const [state, setState] = useState<ReturnType<typeof readState> | null>(null);

  useEffect(() => {
    const sync = () => setState(readState());
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const setMode = useCallback((mode: Mode) => {
    const p = new URLSearchParams();
    if (mode === 'view') p.set('mode', 'view');
    // 작성 화면의 단계·팀 쿼리는 보기 화면 필터와 이름이 겹치므로 전환 때 비운다
    const qs = p.toString();
    window.history.pushState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    setState(readState());
    window.scrollTo({ top: 0 });
  }, []);

  if (!state) return null;

  if (state.snapshot)
    return (
      <>
        <SiteBar />
        <PublicView shareId={state.shareId} />
      </>
    );

  const modeSwitch = (
    <div className="no-print inline-flex shrink-0 rounded-xl border border-white/15 bg-white/5 p-0.5 text-sm" role="tablist" aria-label="화면 전환">
      {([
        ['edit', '작성', PencilLine],
        ['view', '보기', Eye],
      ] as const).map(([m, label, Icon]) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={state.mode === m}
          onClick={() => state.mode !== m && setMode(m)}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 font-semibold transition ${
            state.mode === m ? 'bg-petal text-night' : 'text-brand-100/80 hover:text-white'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <SiteBar right={modeSwitch} />
      {state.mode === 'view' ? <PublicView shareId={state.shareId} onEdit={() => setMode('edit')} /> : <SheetEditor />}
    </>
  );
}
