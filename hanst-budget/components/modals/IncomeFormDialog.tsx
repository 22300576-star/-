'use client';

import { useEffect, useState } from 'react';
import { newId } from '@/lib/budgetStore';
import { num, parseAmount } from '@/lib/format';
import { FUNDS, INCOME_GWANS, type Fund, type IncomeGwan, type IncomeItem } from '@/lib/types';
import { Modal } from '../ui/Modal';

interface Props {
  open: boolean;
  income: IncomeItem | null;
  onSave: (income: IncomeItem) => Promise<boolean>;
  onClose: () => void;
}

export function IncomeFormDialog({ open, income, onSave, onClose }: Props) {
  const [gwan, setGwan] = useState<IncomeGwan>('학생경비');
  const [name, setName] = useState('');
  const [fund, setFund] = useState<Fund>('학생회비');
  const [amount, setAmount] = useState('');
  const [actual, setActual] = useState('');
  const [basis, setBasis] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setGwan(income?.gwan ?? '학생경비');
    setName(income?.name ?? '');
    setFund(income?.fund ?? '학생회비');
    setAmount(income ? num(income.amount) : '');
    setActual(income?.actualAmount != null ? num(income.actualAmount) : '');
    setBasis(income?.basis ?? '');
    setNote(income?.note ?? '');
    setError('');
  }, [open, income]);

  const fmt = (v: string) => {
    const raw = v.replace(/[^\d]/g, '');
    return raw ? num(parseInt(raw, 10)) : '';
  };

  const submit = async () => {
    if (!name.trim()) return setError('항목명을 입력하세요.');
    if (!amount) return setError('예산 금액을 입력하세요.');
    const ok = await onSave({
      id: income?.id ?? `inc-${newId()}`,
      gwan,
      name: name.trim(),
      fund,
      amount: parseAmount(amount),
      actualAmount: actual ? parseAmount(actual) : null,
      basis: basis.trim(),
      note: note.trim(),
    });
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={income ? '수입 항목 수정' : '수입 항목 추가'}
      subtitle="지원금·참가비·이월금 등 행사 재원을 관리합니다."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>취소</button>
          <button type="button" className="btn-primary" onClick={submit}>저장</button>
        </>
      }
    >
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div>
          <label htmlFor="i-gwan" className="label">관</label>
          <select id="i-gwan" data-autofocus className="input" value={gwan} onChange={(e) => setGwan(e.target.value as IncomeGwan)}>
            {INCOME_GWANS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="i-fund" className="label">재원</label>
          <select id="i-fund" className="input" value={fund} onChange={(e) => setFund(e.target.value as Fund)}>
            {FUNDS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="i-name" className="label">항목명 *</label>
          <input id="i-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 학생지원팀 행사 지원금" />
        </div>
        <div>
          <label htmlFor="i-amount" className="label">예산(편성) *</label>
          <input id="i-amount" inputMode="numeric" className="input num text-right" value={amount} onChange={(e) => setAmount(fmt(e.target.value))} />
        </div>
        <div>
          <label htmlFor="i-actual" className="label">결산(실제 입금)</label>
          <input id="i-actual" inputMode="numeric" className="input num text-right" value={actual} onChange={(e) => setActual(fmt(e.target.value))} placeholder="미확정" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="i-basis" className="label">산출근거</label>
          <input id="i-basis" className="input" value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="예: 20,000원 × 283명" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="i-note" className="label">비고</label>
          <input id="i-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error && <p className="text-sm font-semibold text-over sm:col-span-2" role="alert">{error}</p>}
        <button type="submit" className="sr-only">저장</button>
      </form>
    </Modal>
  );
}
