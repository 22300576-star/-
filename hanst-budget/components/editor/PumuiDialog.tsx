'use client';

import { ExternalLink, ImagePlus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { newId } from '@/lib/budgetStore';
import { num, today } from '@/lib/format';
import { isHttpUrl, resizeReceiptImage } from '@/lib/image';
import type { Pumui, Receipt } from '@/lib/types';

interface Props {
  open: boolean;
  path: string;
  budget: number;
  list: Pumui[];
  onSave: (list: Pumui[]) => void;
  /** 품의서 합계를 결산안 산출근거로 넣기 */
  onApplyToSettle: (list: Pumui[]) => void;
  onError: (msg: string) => void;
  onClose: () => void;
}

const blank = (): Pumui => ({
  id: `pm-${newId()}`,
  date: today(),
  vendor: '',
  detail: '',
  amount: 0,
  paidAt: null,
  writer: '',
  receipt: null,
  createdAt: new Date().toISOString(),
});

/** 지출품의서: 항 하나에 여러 장. 영수증(사진·링크)을 붙인다 */
export function PumuiDialog({ open, path, budget, list, onSave, onApplyToSettle, onError, onClose }: Props) {
  const [draft, setDraft] = useState<Pumui | null>(null);
  const [url, setUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setDraft(list.length ? null : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const used = list.reduce((s, p) => s + p.amount, 0);

  const saveDraft = () => {
    if (!draft) return;
    if (!draft.vendor.trim() && !draft.detail.trim()) return onError('거래처나 내역을 적어 주세요.');
    if (draft.amount <= 0) return onError('금액을 적어 주세요.');
    const exists = list.some((p) => p.id === draft.id);
    onSave(exists ? list.map((p) => (p.id === draft.id ? draft : p)) : [...list, draft]);
    setDraft(null);
    setUrl('');
  };

  const attach = async (file: File | undefined) => {
    if (!file || !draft) return;
    try {
      const dataUrl = await resizeReceiptImage(file);
      const receipt: Receipt = { kind: 'image', dataUrl, fileName: file.name, uploadedAt: new Date().toISOString() };
      setDraft({ ...draft, receipt });
    } catch (e) {
      onError(e instanceof Error ? e.message : '사진을 붙이지 못했습니다.');
    }
  };

  const field = 'input';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="지출품의서"
      subtitle={path}
      footer={
        <>
          {list.length > 0 && (
            <button type="button" className="btn-secondary" onClick={() => onApplyToSettle(list)}>
              결산안에 반영 ({num(used)}원)
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>닫기</button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
          <div><dt className="text-xs text-ink-sub">예산</dt><dd className="num font-bold">{num(budget)}원</dd></div>
          <div><dt className="text-xs text-ink-sub">올린 품의서 {list.length}장</dt><dd className="num font-bold">{num(used)}원</dd></div>
          <div><dt className="text-xs text-ink-sub">남은 예산</dt><dd className={`num font-bold ${budget - used < 0 ? 'text-over' : 'text-brand'}`}>{num(budget - used)}원</dd></div>
        </dl>

        {list.length > 0 && (
          <ol className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {list.map((p, i) => (
              <li key={p.id} className="flex items-start gap-3 p-3">
                <span className="num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-sub">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{[p.vendor, p.detail].filter(Boolean).join(' · ')}</p>
                  <p className="num text-xs text-ink-sub">
                    {p.date}{p.writer && ` · ${p.writer}`}{p.paidAt && ` · 결제 ${p.paidAt}`} · {p.receipt ? '영수증 있음' : <span className="text-amber-700">영수증 없음</span>}
                  </p>
                </div>
                <span className="num shrink-0 text-sm font-bold">{num(p.amount)}원</span>
                <button type="button" className="shrink-0 text-xs font-semibold text-brand hover:underline" onClick={() => { setDraft({ ...p }); setUrl(p.receipt?.kind === 'url' ? p.receipt.url ?? '' : ''); }}>
                  열기
                </button>
                <button type="button" aria-label={`${i + 1}번째 품의서 삭제`} className="shrink-0 rounded p-1 text-ink-mute hover:bg-red-50 hover:text-over" onClick={() => onSave(list.filter((x) => x.id !== p.id))}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ol>
        )}

        {draft ? (
          <div className="flex flex-col gap-3 rounded-xl border border-brand/30 bg-brand-50/40 p-3">
            <p className="text-sm font-bold text-ink">{list.some((p) => p.id === draft.id) ? '품의서 고치기' : `${list.length + 1}번째 품의서`}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-xs text-ink-sub">거래처<input className={`${field} mt-1`} value={draft.vendor} onChange={(e) => setDraft({ ...draft, vendor: e.target.value })} placeholder="예: 쇼핑몰, 인쇄소" data-autofocus /></label>
              <label className="text-xs text-ink-sub">내역<input className={`${field} mt-1`} value={draft.detail} onChange={(e) => setDraft({ ...draft, detail: e.target.value })} placeholder="산 물건·서비스" /></label>
              <label className="text-xs text-ink-sub">금액
                <input
                  className={`${field} num mt-1 text-right`}
                  inputMode="numeric"
                  value={draft.amount ? num(draft.amount) : ''}
                  onChange={(e) => setDraft({ ...draft, amount: parseInt(e.target.value.replace(/[^\d]/g, ''), 10) || 0 })}
                  placeholder="0"
                />
              </label>
              <label className="text-xs text-ink-sub">작성자<input className={`${field} mt-1`} value={draft.writer} onChange={(e) => setDraft({ ...draft, writer: e.target.value })} /></label>
              <label className="text-xs text-ink-sub">품의일<input type="date" className={`${field} mt-1`} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></label>
              <label className="text-xs text-ink-sub">결제일<input type="date" className={`${field} mt-1`} value={draft.paidAt ?? ''} onChange={(e) => setDraft({ ...draft, paidAt: e.target.value || null })} /></label>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /> 영수증 사진</button>
              <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ''; }} />
              <input
                className={`${field} flex-1`}
                placeholder="또는 영수증 링크 (https://…)"
                value={url}
                onChange={(e) => {
                  const v = e.target.value;
                  setUrl(v);
                  if (isHttpUrl(v)) setDraft({ ...draft, receipt: { kind: 'url', url: v, uploadedAt: new Date().toISOString() } });
                  else if (draft.receipt?.kind === 'url') setDraft({ ...draft, receipt: null });
                }}
              />
            </div>
            {draft.receipt && (
              <p className="flex items-center gap-2 text-xs text-emerald-700">
                영수증: {draft.receipt.kind === 'image' ? draft.receipt.fileName ?? '사진' : <a href={draft.receipt.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">링크 <ExternalLink className="h-3 w-3" /></a>}
                <button type="button" className="text-ink-mute hover:text-over" onClick={() => { setDraft({ ...draft, receipt: null }); setUrl(''); }}>빼기</button>
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={saveDraft}>저장</button>
              <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>취소</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-secondary self-start" onClick={() => setDraft(blank())}>
            <Plus className="h-4 w-4" /> {list.length + 1}번째 품의서 쓰기
          </button>
        )}
      </div>
    </Modal>
  );
}
