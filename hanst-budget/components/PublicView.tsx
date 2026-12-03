'use client';

import { AlertCircle, FileClock, Info } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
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

export function PublicView({ shareId }: { shareId: string }) {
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

  if (state.status === 'empty') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <FileClock className="h-10 w-10 text-ink-mute" aria-hidden />
        <h1 className="text-xl font-bold">아직 공개된 예결산안이 없습니다</h1>
        <p className="text-sm leading-relaxed text-ink-sub">
          기획운영팀이 예결산안을 작성하면 공유 링크로 공개됩니다.
          <br />
          관리자에게 &lsquo;데이터 포함 공유 링크&rsquo;를 받아 열어 주세요.
        </p>
        <Link href="/" className="btn-secondary">처음으로</Link>
      </main>
    );
  }

  if (state.status === 'notfound') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <AlertCircle className="h-10 w-10 text-ink-mute" aria-hidden />
        <h1 className="text-xl font-bold">존재하지 않는 공유 링크입니다</h1>
        <p className="text-sm text-ink-sub">
          링크 주소(<span className="num font-semibold text-ink">{shareId}</span>)를 다시 확인해 주세요. 관리자에게 &lsquo;데이터 포함 링크&rsquo;를 요청하면 어느 기기에서나 열람할 수 있습니다.
        </p>
        <Link href={`/s/${DEFAULT_SHARE_ID}`} className="btn-primary">기본 공개 예결산안 보기</Link>
      </main>
    );
  }

  const banner =
    state.source === 'hash' ? (
      <div className="no-print flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand ring-1 ring-inset ring-brand-100" role="note">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>공유 링크에 담긴 시점의 데이터입니다(v{state.doc.meta.version}). 이미지 영수증 원본은 관리자 기기에만 저장되어 있습니다.</span>
      </div>
    ) : null;

  return (
    <BudgetDashboard
      doc={state.doc}
      mode="public"
      top={banner}
      footer={
        <footer className="border-t border-line pt-6 text-center text-xs leading-relaxed text-ink-sub">
          본 자료는 2027 한스트 기획운영팀이 작성·공개합니다. 문의: 기획운영팀
          <br />
          <span className="num">공유 ID {shareId}</span>
        </footer>
      }
    />
  );
}
