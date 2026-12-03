'use client';

import { ExternalLink, FileX2 } from 'lucide-react';
import { accountPath, getAccount } from '@/lib/accounts';
import { actualOf, basisText, confirmedBudget, diffOf, resolveStatus } from '@/lib/calc';
import { num } from '@/lib/format';
import { isImageUrl } from '@/lib/image';
import type { BudgetItem } from '@/lib/types';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import { TeamBadge } from '../ui/TeamBadge';

export function ReceiptModal({ item, onClose }: { item: BudgetItem | null; onClose: () => void }) {
  if (!item) return null;
  const acc = getAccount(item.hang);
  const remain = diffOf(item);
  const r = item.receipt;
  const imgSrc = r?.kind === 'image' ? r.dataUrl : r?.kind === 'url' && r.url && isImageUrl(r.url) ? r.url : undefined;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="지출 상세"
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <TeamBadge teamId={item.teamId} />
          <span>{accountPath(item.hang)} · {acc.hang}</span>
          <span className="font-semibold text-ink">{item.name}</span>
        </span>
      }
      footer={<button type="button" className="btn-secondary" onClick={onClose} data-autofocus>닫기</button>}
    >
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-line">
        <div>
          <p className="text-xs text-ink-sub">예산</p>
          <p className="num mt-1 text-base font-bold sm:text-lg">{num(confirmedBudget(item))}원</p>
        </div>
        <div>
          <p className="text-xs text-ink-sub">집행</p>
          <p className="num mt-1 text-base font-bold sm:text-lg">{item.actualAmount === null ? '—' : `${num(actualOf(item))}원`}</p>
        </div>
        <div>
          <p className="text-xs text-ink-sub">남은 예산</p>
          <p className={`num mt-1 text-base font-bold sm:text-lg ${remain < 0 ? 'text-over' : 'text-save'}`}>
            {remain < 0 ? `${num(-remain)}원 초과` : `${num(remain)}원`}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-xl border border-line bg-slate-50">
          {!r && (
            <div className="flex flex-col items-center gap-2 p-6 text-sm text-ink-sub">
              <FileX2 className="h-8 w-8 text-ink-mute" aria-hidden />
              등록된 영수증이 없습니다
            </div>
          )}
          {r && imgSrc && (
            <a href={imgSrc} target="_blank" rel="noreferrer" className="block w-full" title="원본 크기로 보기">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgSrc} alt={`${item.name} 영수증`} className="mx-auto max-h-[420px] w-auto object-contain" />
            </a>
          )}
          {r?.kind === 'image' && !r.dataUrl && (
            <p className="p-6 text-center text-sm text-ink-sub">이미지 영수증이 등록되어 있습니다.<br />원본 이미지는 관리자 기기에만 저장되어 있습니다.</p>
          )}
          {r?.kind === 'url' && r.url && !imgSrc && (
            <div className="flex flex-col items-center gap-3 p-6 text-center text-sm">
              <p className="text-ink-sub">외부 링크로 등록된 영수증입니다.</p>
              <a href={r.url} target="_blank" rel="noreferrer" className="btn-secondary break-all">
                <ExternalLink className="h-4 w-4 shrink-0" /> 영수증 열기
              </a>
              <p className="break-all text-xs text-ink-mute">{r.url}</p>
            </div>
          )}
        </div>
        <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-2.5 text-sm">
          <dt className="text-ink-sub">상태</dt>
          <dd><StatusBadge status={resolveStatus(item)} /></dd>
          <dt className="text-ink-sub">집행일자</dt>
          <dd className="num">{item.executedAt ?? '—'}</dd>
          <dt className="text-ink-sub">결제수단</dt>
          <dd>{item.paymentMethod ?? '—'}</dd>
          <dt className="text-ink-sub">거래처</dt>
          <dd>{item.vendor || '—'}</dd>
          <dt className="text-ink-sub">재원</dt>
          <dd>{item.fund}</dd>
          <dt className="text-ink-sub">산출근거</dt>
          <dd className="num">{basisText(item)}{item.revisedAmount !== null && <span className="block text-xs text-indigo-700">추경 확정 예산 {num(item.revisedAmount)}원</span>}</dd>
          <dt className="text-ink-sub">지출 사유</dt>
          <dd className="whitespace-pre-wrap leading-relaxed">{item.reason || '—'}</dd>
          <dt className="text-ink-sub">비고</dt>
          <dd className="whitespace-pre-wrap">{item.note || '—'}</dd>
        </dl>
      </div>
    </Modal>
  );
}
