'use client';

import { FileClock, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Logo, NightCard } from './brand/Brand';
import { budgetStore, decodeShareHash, DEFAULT_SHARE_ID, STORAGE_KEY } from '@/lib/budgetStore';
import { isEmptyDocument } from '@/lib/emptyDoc';
import type { BudgetDocument } from '@/lib/types';
import { BudgetDashboard } from './BudgetDashboard';

type Source = 'hash' | 'store';
type State = { status: 'loading' } | { status: 'notfound' } | { status: 'empty' } | { status: 'ready'; doc: BudgetDocument; source: Source };

function hasLocalData(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function PublicView({ shareId, onEdit }: { shareId: string; onEdit?: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    const resolve = async () => {
      const m = window.location.hash.match(/[#&]d=([^&]+)/);
      if (m) {
        const fromHash = decodeShareHash(m[1]);
        if (fromHash) {
          if (alive) setState({ status: 'ready', doc: fromHash, source: 'hash' });
          return;
        }
      }
      if (hasLocalData()) {
        try {
          const doc = await budgetStore.getByShareId(shareId);
          if (!alive) return;
          setState(!doc ? { status: 'notfound' } : isEmptyDocument(doc) ? { status: 'empty' } : { status: 'ready', doc, source: 'store' });
          return;
        } catch {
          /* 손상된 로컬 데이터 → 아래 fallback */
        }
      }
      if (!alive) return;
      setState(shareId === DEFAULT_SHARE_ID ? { status: 'empty' } : { status: 'notfound' });
    };
    void resolve();
    const unsub = budgetStore.subscribe(() => void resolve());
    const onHash = () => void resolve();
    window.addEventListener('hashchange', onHash);
    return () => {
      alive = false;
      unsub();
      window.removeEventListener('hashchange', onHash);
    };
  }, [shareId]);

  if (state.status === 'loading') {
    return (
      <main className="mx-auto max-w-[1280px] px-4 py-10" aria-busy="true">
        <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />)}
        </div>
        <div className="mt-6 h-80 animate-pulse rounded-xl bg-slate-200" />
      </main>
    );
  }

  if (state.status === 'empty' || state.status === 'notfound') {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-64px)] max-w-md flex-col items-center justify-center gap-4 px-4 py-10 text-center">
        <NightCard className="w-full px-6 py-8">
          <Logo size="lg" className="mx-auto w-[220px]" />
        </NightCard>
        <FileClock className="mt-2 h-8 w-8 text-petal" aria-hidden />
        <h1 className="text-2xl text-ink">{state.status === 'empty' ? '아직 작성된 예결산안이 없습니다' : '공유 링크를 열 수 없습니다'}</h1>
        <p className="text-sm leading-relaxed text-ink-sub">
          {onEdit ? '작성 화면에서 수입과 지출을 적으면 여기서 공개용 화면으로 볼 수 있습니다.' : '링크가 잘렸을 수 있습니다. 공유 링크를 처음부터 끝까지 다시 복사해 열어 주세요.'}
        </p>
        {onEdit && <button type="button" className="btn-primary" onClick={onEdit}>작성하러 가기</button>}
      </main>
    );
  }

  const banner =
    state.source === 'hash' ? (
      <div className="no-print flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand ring-1 ring-inset ring-petal-200" role="note">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>공유 링크에 담긴 시점의 내용입니다(v{state.doc.meta.version}). 영수증 사진 원본은 작성한 기기에만 있습니다.</span>
      </div>
    ) : null;

  return (
    <BudgetDashboard
      doc={state.doc}
      mode="public"
      top={banner}
      footer={
        <footer className="border-t border-line pt-6 text-center text-xs leading-relaxed text-ink-sub">
          본 자료는 {state.doc.meta.orgName}이(가) 작성·공개합니다.
          <br />
          <span className="num">공유 ID {shareId}</span>
        </footer>
      }
    />
  );
}
