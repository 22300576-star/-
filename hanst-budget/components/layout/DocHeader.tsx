import { Download, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { dateTime } from '@/lib/format';
import type { DocMeta } from '@/lib/types';

interface Props {
  meta: DocMeta;
  mode: 'public' | 'admin';
  onCsv: () => void;
  onPrint: () => void;
  actions?: ReactNode;
  nav?: ReactNode;
}

export function DocHeader({ meta, mode, onCsv, onPrint, actions, nav }: Props) {
  return (
    <header className="flex flex-col gap-4">
      {nav && <div className="no-print flex items-center justify-between text-sm">{nav}</div>}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {mode === 'admin' && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-brand">관리자 · 기획운영팀</p>}
          <h1 className="text-xl font-bold leading-tight text-ink sm:text-2xl">{meta.title}</h1>
          <p className="mt-1 text-sm text-ink-sub">
            서류에 찍히는 기구 이름 <span className="ml-1 font-semibold text-ink">{meta.orgName}</span>
          </p>
          <p className="num mt-1 text-xs text-ink-sub">
            {mode === 'admin' ? (
              <>
                v{meta.version} · <span className="font-semibold text-emerald-700">저장됨</span> · {dateTime(meta.updatedAt)}
              </>
            ) : (
              <>
                최종 업데이트 {dateTime(meta.updatedAt)} · v{meta.version}
              </>
            )}
            <span className="print-only">인쇄 일시 {dateTime(new Date().toISOString())}</span>
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          {actions}
          <button type="button" className="btn-secondary" onClick={onCsv}>
            <Download className="h-4 w-4" aria-hidden /> <span>CSV<span className="hidden sm:inline"> 다운로드</span></span>
          </button>
          <button type="button" className="btn-primary" onClick={onPrint}>
            <Printer className="h-4 w-4" aria-hidden /> <span>인쇄<span className="hidden sm:inline">용 리포트</span></span>
          </button>
        </div>
      </div>
    </header>
  );
}
