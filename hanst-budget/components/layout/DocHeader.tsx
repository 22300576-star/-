import { Download, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { NightCard } from '@/components/brand/Brand';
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
      <NightCard className="px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-semibold text-petal-300">{mode === 'admin' ? '관리자 · 기획운영팀' : '공개 예·결산'}</p>
            <h1 className="text-2xl leading-tight text-[#F9D7E7] sm:text-[2rem]">{meta.title}</h1>
            <p className="mt-1.5 text-sm text-brand-100/70">
              서류에 찍히는 기구 이름 <span className="ml-1 font-semibold text-brand-100">{meta.orgName}</span>
            </p>
            <p className="num mt-1 text-xs text-brand-100/60">
              {mode === 'admin' ? <>v{meta.version} · 저장됨 · {dateTime(meta.updatedAt)}</> : <>최종 업데이트 {dateTime(meta.updatedAt)} · v{meta.version}</>}
              <span className="print-only">인쇄 일시 {dateTime(new Date().toISOString())}</span>
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {actions}
            <button type="button" className="btn-on-night" onClick={onCsv}>
              <Download className="h-4 w-4" aria-hidden /> <span>CSV<span className="hidden sm:inline"> 다운로드</span></span>
            </button>
            <button type="button" className="btn-petal" onClick={onPrint}>
              <Printer className="h-4 w-4" aria-hidden /> <span>인쇄<span className="hidden sm:inline">용 리포트</span></span>
            </button>
          </div>
        </div>
      </NightCard>
    </header>
  );
}
