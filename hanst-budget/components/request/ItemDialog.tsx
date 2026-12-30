'use client';

import { Wand2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Modal } from '@/components/ui/Modal';
import { CATEGORIES, DATE_MAX, DATE_MIN, FUNDS, METHODS, PRIORITIES, SUBTEAMS, categoryRule } from '@/lib/request/constants';
import { amountOf, invalidFields, isBlank, missingFields } from '@/lib/request/calc';
import { num } from '@/lib/format';
import type { ItemField, ItemPatch, RequestItem } from '@/lib/request/types';
import { DateCell, fmtNumber, NumberCell, SelectCell, TextCell } from './cells';
import { isUrl } from './RequestTable';

/** 산출근거 칸에 넣을 계산식: 3,000원 × 20개 + 배송비 3,000원 = 63,000원 */
export function basisFormula(it: RequestItem): string {
  const a = amountOf(it);
  if (a === null) return '';
  if (it.qty === null || it.unitPrice === null) return `배송비 ${fmtNumber(it.shipping)}원`;
  const ship = it.shipping ? ` + 배송비 ${fmtNumber(it.shipping)}원` : '';
  return `${fmtNumber(it.unitPrice)}원 × ${fmtNumber(it.qty)}${it.unit}${ship} = ${num(a)}원`;
}

function Field({ label, star, flag, hint, children, wide }: { label: string; star?: boolean; flag?: boolean; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <span className="label">
        {label}
        {star && <span className="ml-0.5 text-petal-600">★</span>}
        {flag && <span className="ml-1.5 rounded bg-amber-100 px-1 text-[11px] font-semibold text-amber-800">확인</span>}
      </span>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  );
}

interface Props {
  item: RequestItem | null;
  no: string;
  showSubteam: boolean;
  showAccounting: boolean;
  readOnly: boolean;
  onPatch: (id: string, patch: ItemPatch) => void;
  onClose: () => void;
}

/** 한 줄 자세히: 양식의 모든 칸을 세로로 (휴대폰에서 고치기 편하게) */
export function ItemDialog({ item, no, showSubteam, showAccounting, readOnly, onPatch, onClose }: Props) {
  if (!item) return null;
  const it = item;
  const set = (patch: ItemPatch) => onPatch(it.id, patch);
  const flags = new Set<ItemField>(isBlank(it) ? [] : [...missingFields(it), ...invalidFields(it)]);
  const amount = amountOf(it);
  const formula = basisFormula(it);
  const input = 'input';
  const ro = { disabled: readOnly, className: input };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={it.item.trim() || '새 항목'}
      subtitle={
        <span className="num">
          {no ? `${no} · ` : ''}
          {SUBTEAMS.find((s) => s.id === it.subteam)?.name} · 요청금액 {amount === null ? '—' : `${num(amount)}원`}
        </span>
      }
      footer={
        <button type="button" className="btn-primary" onClick={onClose}>
          닫기
        </button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {showSubteam && (
          <Field label="세부팀" star>
            <SelectCell
              label="세부팀"
              value={SUBTEAMS.find((s) => s.id === it.subteam)?.name ?? ''}
              options={SUBTEAMS.map((s) => s.name)}
              onCommit={(v) => {
                const id = SUBTEAMS.find((s) => s.name === v)?.id;
                if (id) set({ subteam: id });
              }}
              {...ro}
            />
          </Field>
        )}
        <Field label="활용 프로그램" hint="이 물품을 쓰는 프로그램">
          <TextCell label="활용 프로그램" value={it.program} onCommit={(v) => set({ program: v })} placeholder="예: 밤나눔" {...ro} />
        </Field>
        <Field label="분류" star flag={flags.has('category')} hint={categoryRule(it.category) || '분류 기준은 아래 카드를 참고하세요'}>
          <SelectCell
            label="분류"
            value={it.category}
            options={CATEGORIES.map((c) => c.name)}
            onCommit={(v) => set({ category: v })}
            {...ro}
          />
        </Field>
        <Field label="품목(내역)" star flag={flags.has('item')} wide={!showSubteam}>
          <TextCell label="품목(내역)" value={it.item} onCommit={(v) => set({ item: v })} placeholder="예: 생수 500ml" {...ro} />
        </Field>
      </div>

      <h3 className="mb-2 mt-6 text-sm font-bold text-ink">금액</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="단위(숫자)" star flag={flags.has('qty')}>
          <NumberCell label="단위(숫자)" value={it.qty} onCommit={(v) => set({ qty: v })} {...ro} />
        </Field>
        <Field label="단위명">
          <TextCell label="단위명" value={it.unit} list="unit-options-dialog" maxLength={20} onCommit={(v) => set({ unit: v })} placeholder="개" {...ro} />
        </Field>
        <Field label="단가(숫자)" star flag={flags.has('unitPrice')}>
          <NumberCell label="단가" value={it.unitPrice} onCommit={(v) => set({ unitPrice: v })} {...ro} />
        </Field>
        <Field label="배송비">
          <NumberCell label="배송비" value={it.shipping} onCommit={(v) => set({ shipping: v })} {...ro} />
        </Field>
      </div>
      <datalist id="unit-options-dialog">
        {['개', '봉', '박스', '세트', '장', '부', '병', '롤', '대', '인분', '명', '회', '식'].map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-ink-sub">
        요청금액(자동) = 단위 × 단가 + 배송비 →{' '}
        <b className="num text-ink">{amount === null ? '단위와 단가를 적으면 계산됩니다' : `${num(amount)}원`}</b>
      </p>

      <h3 className="mb-2 mt-6 text-sm font-bold text-ink">근거와 일정</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="산출근거"
          star
          flag={flags.has('basis')}
          wide
          hint={
            !readOnly && formula && !it.basis.includes(formula) ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 font-semibold text-iris hover:underline"
                onClick={() => set({ basis: it.basis ? `${it.basis} · ${formula}` : formula })}
              >
                <Wand2 className="h-3.5 w-3.5" /> 계산식 넣기: {formula}
              </button>
            ) : (
              '왜 이만큼 필요한지 (예: 참가자 120명 × 1병)'
            )
          }
        >
          <TextCell label="산출근거" value={it.basis} maxLength={1000} onCommit={(v) => set({ basis: v })} {...ro} />
        </Field>
        <Field label="중요도" star flag={flags.has('priority')} hint="요약표에서 중요도별로 모입니다">
          <SelectCell label="중요도" value={it.priority} options={PRIORITIES} onCommit={(v) => set({ priority: v })} {...ro} />
        </Field>
        <Field label="지출 방법" star flag={flags.has('method')} hint="확인 중은 선결제·후결제 합계에서 빠집니다">
          <SelectCell label="지출 방법" value={it.method} options={METHODS} onCommit={(v) => set({ method: v })} {...ro} />
        </Field>
        <Field label="지출 필요일" star flag={flags.has('needDate')}>
          <DateCell label="지출 필요일" value={it.needDate} min={DATE_MIN} max={DATE_MAX} onCommit={(v) => set({ needDate: v })} {...ro} />
        </Field>
        <Field label="거래 업체">
          <TextCell label="거래 업체" value={it.vendor} onCommit={(v) => set({ vendor: v })} {...ro} />
        </Field>
        <Field
          label="링크·비고"
          wide
          hint={
            isUrl(it.note) ? (
              <a href={it.note.trim()} target="_blank" rel="noreferrer noopener" className="font-semibold text-iris hover:underline">
                링크 열기
              </a>
            ) : undefined
          }
        >
          <TextCell label="링크·비고" value={it.note} maxLength={1000} onCommit={(v) => set({ note: v })} {...ro} />
        </Field>
      </div>

      {showAccounting && (
        <>
          <h3 className="mb-2 mt-6 text-sm font-bold text-[#2B4C7E]">본부 회계 작성</h3>
          <div className="grid gap-4 rounded-xl bg-[#EEF4FC] p-3 sm:grid-cols-3">
            <Field label="승인액">
              <NumberCell label="승인액" value={it.approved} onCommit={(v) => set({ approved: v })} {...ro} />
            </Field>
            <Field label="재원" flag={flags.has('fund')} hint={it.method === '선결제 필수' && it.fund === 'OT비' ? '선결제 필수인데 OT비입니다' : undefined}>
              <SelectCell label="재원" value={it.fund} options={FUNDS} onCommit={(v) => set({ fund: v })} {...ro} />
            </Field>
            <Field label="조정 사유">
              <TextCell label="조정 사유" value={it.adjustReason} maxLength={500} onCommit={(v) => set({ adjustReason: v })} {...ro} />
            </Field>
          </div>
        </>
      )}
    </Modal>
  );
}
