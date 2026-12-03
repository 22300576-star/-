'use client';

import { Check, Copy, Link2, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SHARE_ID, encodeShareHash } from '@/lib/budgetStore';
import { dateTime } from '@/lib/format';
import type { BudgetDocument, ShareLink } from '@/lib/types';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

interface Props {
  doc: BudgetDocument;
  onCreate: (mode: 'live' | 'snapshot') => Promise<ShareLink | null>;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
}

export function ShareLinkBar({ doc, onCreate, onToast }: Props) {
  const [origin, setOrigin] = useState('');
  const [selected, setSelected] = useState(DEFAULT_SHARE_ID);
  const [withData, setWithData] = useState(true);
  const [newMode, setNewMode] = useState<'live' | 'snapshot'>('live');
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const links = doc.shareLinks.length ? doc.shareLinks : [{ shareId: DEFAULT_SHARE_ID, createdAt: doc.meta.updatedAt, mode: 'live' as const }];
  const link = links.find((l) => l.shareId === selected) ?? links[0];

  const url = useMemo(() => {
    if (!origin) return '';
    const base = `${origin}/s/${link.shareId}`;
    if (!withData) return base;
    const source = link.mode === 'snapshot' && link.snapshot ? link.snapshot : doc;
    return `${base}#d=${encodeShareHash(source)}`;
  }, [origin, link, withData, doc]);

  const copy = async (target = url) => {
    const ok = await copyText(target);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      onToast('공유 링크를 복사했습니다');
    } else onToast('복사하지 못했습니다. 주소를 직접 선택해 복사하세요.', 'error');
  };

  const create = async () => {
    const l = await onCreate(newMode);
    if (!l) return;
    setSelected(l.shareId);
    const base = `${window.location.origin}/s/${l.shareId}`;
    const source = l.mode === 'snapshot' && l.snapshot ? l.snapshot : doc;
    await copy(withData ? `${base}#d=${encodeShareHash(source)}` : base);
  };

  return (
    <section aria-label="공유 링크" className="no-print rounded-xl border border-line bg-slate-50 p-3 sm:p-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-ink"><Link2 className="h-4 w-4" /> 공유 링크</span>
        <label className="sr-only" htmlFor="share-select">공유 링크 선택</label>
        <select id="share-select" className="input lg:w-60" value={link.shareId} onChange={(e) => setSelected(e.target.value)}>
          {links.map((l) => (
            <option key={l.shareId} value={l.shareId}>
              {l.shareId === DEFAULT_SHARE_ID ? '기본 공개 · ' : ''}
              {l.shareId} ({l.mode === 'live' ? '실시간' : `스냅샷 ${dateTime(l.createdAt)}`})
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="share-url">공유 URL</label>
        <input id="share-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="input num min-w-0 flex-1 bg-white text-xs" />
        <button type="button" className="btn-primary shrink-0" onClick={() => copy()} disabled={!url}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} 복사
        </button>
      </div>
      <div className="mt-2 flex flex-col gap-2 text-xs text-ink-sub sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-[#003876]" checked={withData} onChange={(e) => setWithData(e.target.checked)} />
          <span>
            <b className="text-ink">데이터 포함 링크</b> — 다른 기기에서도 같은 내용이 보이도록 주소에 데이터를 담습니다(이미지 영수증 제외).
          </span>
        </label>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-white p-0.5" role="radiogroup" aria-label="새 링크 종류">
            {(['live', 'snapshot'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={newMode === m}
                onClick={() => setNewMode(m)}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${newMode === m ? 'bg-brand text-white' : 'text-ink-sub'}`}
              >
                {m === 'live' ? '실시간' : '스냅샷'}
              </button>
            ))}
          </div>
          <button type="button" className="btn-secondary min-h-[34px] px-2.5 text-xs" onClick={create}>
            <Plus className="h-3.5 w-3.5" /> 새 링크 발급·복사
          </button>
        </div>
      </div>
    </section>
  );
}
