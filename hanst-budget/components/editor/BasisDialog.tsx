'use client';

import { ClipboardPaste, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { num } from '@/lib/format';
import { blankLine, lineAmount, linesSentence, parseOrderText, sumLines } from '@/lib/lines';
import type { BasisLine, Fund, SheetStage } from '@/lib/types';
import { FUNDS } from '@/lib/types';

interface Props {
  open: boolean;
  /** 팀 · 장 · 관 · 항 */
  path: string;
  stage: SheetStage;
  initial: BasisLine[];
  defaultFund: Fund;
  /** 추경·결산에서 비어 있을 때 '예산안 그대로 가져오기' */
  copyFrom?: { label: string; lines: BasisLine[] };
  onSave: (lines: BasisLine[]) => void;
  onClose: () => void;
}

const cell =
  'w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm text-ink placeholder:text-ink-mute focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';

/** 산출근거 편집: 내역과 단가·수량만 적으면 금액과 문장은 만들어진다 */
export function BasisDialog({ open, path, stage, initial, defaultFund, copyFrom, onSave, onClose }: Props) {
  const [lines, setLines] = useState<BasisLine[]>([]);
  const [paste, setPaste] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLines(initial.length ? initial.map((l) => ({ ...l })) : [blankLine(defaultFund)]);
    setPaste(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (id: string, patch: Partial<BasisLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const add = () => {
    const last = lines[lines.length - 1];
    const l = blankLine(last?.fund ?? defaultFund);
    setLines((ls) => [...ls, l]);
    setTimeout(() => document.getElementById(`label-${l.id}`)?.focus(), 30);
  };
  const cleaned = () => lines.filter((l) => l.label.trim() || l.unitPrice);
  const close = () => {
    onSave(cleaned());
    onClose();
  };

  const s = sumLines(cleaned());
  const sentence = linesSentence(cleaned());

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title={`${stage} 산출근거`}
      subtitle={path}
      footer={
        <button type="button" className="btn-primary" onClick={close}>
          닫기
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-sm text-ink-sub">내역과 단가·수량만 적으면 금액과 문장은 만들어집니다</p>
          <div className="text-right">
            <p className="num text-2xl font-bold text-ink">{num(s.total)}원</p>
            <p className="num text-xs text-ink-sub">학생회비 {num(s.학생회비)} · 비학생회비 {num(s.비학생회비)}</p>
          </div>
        </div>

        {copyFrom && copyFrom.lines.length > 0 && cleaned().length === 0 && (
          <button type="button" className="btn-secondary self-start" onClick={() => setLines(copyFrom.lines.map((l) => ({ ...l, id: blankLine().id })))}>
            {copyFrom.label}
          </button>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] table-fixed border-collapse text-sm">
            <thead className="text-left text-xs font-semibold text-ink-sub">
              <tr>
                <th className="px-1 pb-1.5">내역</th>
                <th className="w-[112px] px-1 pb-1.5 text-right">단가</th>
                <th className="w-[64px] px-1 pb-1.5 text-right">수량</th>
                <th className="w-[120px] px-1 pb-1.5">재원</th>
                <th className="w-[72px] px-1 pb-1.5">더함/뺌</th>
                <th className="w-[100px] px-1 pb-1.5 text-right">금액</th>
                <th className="w-8" aria-label="삭제" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, idx) => (
                <tr key={l.id}>
                  <td className="px-1 py-1">
                    <input
                      id={`label-${l.id}`}
                      aria-label={`${idx + 1}번째 내역`}
                      className={cell}
                      value={l.label}
                      placeholder="예: 현수막 출력"
                      data-autofocus={idx === 0 ? true : undefined}
                      onChange={(e) => set(l.id, { label: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), document.getElementById(`price-${l.id}`)?.focus())}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      id={`price-${l.id}`}
                      aria-label={`${idx + 1}번째 단가`}
                      inputMode="numeric"
                      className={`${cell} num text-right`}
                      value={l.unitPrice ? num(l.unitPrice) : ''}
                      placeholder="0"
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => set(l.id, { unitPrice: parseInt(e.target.value.replace(/[^\d]/g, ''), 10) || 0 })}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), document.getElementById(`qty-${l.id}`)?.focus())}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      id={`qty-${l.id}`}
                      aria-label={`${idx + 1}번째 수량`}
                      inputMode="numeric"
                      className={`${cell} num text-right`}
                      value={l.qty ? String(l.qty) : ''}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => set(l.id, { qty: parseInt(e.target.value.replace(/[^\d]/g, ''), 10) || 0 })}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const next = lines[idx + 1];
                        if (next) document.getElementById(`label-${next.id}`)?.focus();
                        else add();
                      }}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <select aria-label={`${idx + 1}번째 재원`} className={cell} value={l.fund} onChange={(e) => set(l.id, { fund: e.target.value as Fund })}>
                      {FUNDS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </td>
                  <td className="px-1 py-1">
                    <select aria-label={`${idx + 1}번째 더함/뺌`} className={cell} value={l.sign} onChange={(e) => set(l.id, { sign: Number(e.target.value) === -1 ? -1 : 1 })}>
                      <option value={1}>더함</option>
                      <option value={-1}>뺌</option>
                    </select>
                  </td>
                  <td className={`num px-1 py-1 text-right font-semibold ${l.sign < 0 ? 'text-over' : 'text-ink'}`}>{num(lineAmount(l))}</td>
                  <td className="px-1 py-1 text-center">
                    <button type="button" aria-label={`${idx + 1}번째 내역 삭제`} className="rounded p-1 text-ink-mute hover:bg-red-50 hover:text-over" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={add}><Plus className="h-4 w-4" /> 내역 추가</button>
          <button type="button" className="btn-ghost" onClick={() => setPaste(paste === null ? '' : null)}><ClipboardPaste className="h-4 w-4" /> 주문내역 붙여넣기</button>
        </div>

        {paste !== null && (
          <div className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
            <label htmlFor="order-paste" className="text-xs text-ink-sub">
              주문내역·엑셀 표를 그대로 붙여넣으세요. 한 줄에 내역 하나 (예: <span className="num">명찰 1,200 30</span>, <span className="num">현수막 68,000원 x 2개</span>)
            </label>
            <textarea id="order-paste" rows={4} className="input font-mono text-xs" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button
              type="button"
              className="btn-primary self-start"
              disabled={!paste.trim()}
              onClick={() => {
                const parsed = parseOrderText(paste, lines[lines.length - 1]?.fund ?? defaultFund);
                setLines((ls) => [...ls.filter((l) => l.label.trim() || l.unitPrice), ...parsed]);
                setPaste(null);
              }}
            >
              {parseOrderText(paste, defaultFund).length}줄 넣기
            </button>
          </div>
        )}

        <div className="rounded-xl border border-line p-3">
          <p className="text-xs font-semibold text-ink-sub">{stage}에 이렇게 들어갑니다</p>
          <p className="num mt-1 break-all text-sm text-ink">{sentence || <span className="text-ink-mute">내역을 적으면 문장이 만들어집니다</span>}</p>
        </div>
      </div>
    </Modal>
  );
}
