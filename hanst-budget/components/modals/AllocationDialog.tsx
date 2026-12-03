'use client';

import { useEffect, useState } from 'react';
import { num, parseAmount } from '@/lib/format';
import { TEAMS } from '@/lib/teams';
import type { TeamAllocation, TeamId } from '@/lib/types';
import { Modal } from '../ui/Modal';

interface Props {
  open: boolean;
  allocations: TeamAllocation[];
  planned: Record<TeamId, number>;
  incomeTotal: number;
  onSave: (a: TeamAllocation[]) => Promise<boolean>;
  onClose: () => void;
}

export function AllocationDialog({ open, allocations, planned, incomeTotal, onSave, onClose }: Props) {
  const [values, setValues] = useState<Record<TeamId, string>>({} as Record<TeamId, string>);

  useEffect(() => {
    if (!open) return;
    const v = {} as Record<TeamId, string>;
    for (const t of TEAMS) v[t.id] = num(allocations.find((a) => a.teamId === t.id)?.amount ?? 0);
    setValues(v);
  }, [open, allocations]);

  const total = TEAMS.reduce((s, t) => s + parseAmount(values[t.id] ?? '0'), 0);
  const unassigned = incomeTotal - total;

  const submit = async () => {
    const ok = await onSave(TEAMS.map((t) => ({ teamId: t.id, amount: parseAmount(values[t.id] ?? '0') })));
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="팀별 배정 예산"
      subtitle="수입 총계 안에서 6개 팀에 예산을 배정합니다."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>취소</button>
          <button type="button" className="btn-primary" onClick={submit}>저장</button>
        </>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-sub">
              <th className="pb-2">팀</th>
              <th className="pb-2 text-right">배정 예산</th>
              <th className="hidden pb-2 text-right sm:table-cell">항목 편성</th>
              <th className="pb-2 text-right">차이</th>
            </tr>
          </thead>
          <tbody>
            {TEAMS.map((t, idx) => {
              const amt = parseAmount(values[t.id] ?? '0');
              const gap = amt - planned[t.id];
              return (
                <tr key={t.id} className="border-t border-line">
                  <td className="py-2">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                      {t.name}
                    </span>
                  </td>
                  <td className="py-2">
                    <label className="sr-only" htmlFor={`alloc-${t.id}`}>{t.name} 배정 예산</label>
                    <input
                      id={`alloc-${t.id}`}
                      data-autofocus={idx === 0 ? true : undefined}
                      inputMode="numeric"
                      className="input num ml-auto w-36 text-right"
                      value={values[t.id] ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, '');
                        setValues((s) => ({ ...s, [t.id]: raw ? num(parseInt(raw, 10)) : '' }));
                      }}
                    />
                  </td>
                  <td className="num hidden py-2 text-right text-ink-sub sm:table-cell">{num(planned[t.id])}</td>
                  <td className={`num py-2 text-right font-semibold ${gap < 0 ? 'text-over' : 'text-ink-sub'}`}>{gap < 0 ? `−${num(-gap)}` : num(gap)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
          <div>
            <dt className="text-ink-sub">배정 합계</dt>
            <dd className="num mt-0.5 text-sm font-bold">{num(total)}원</dd>
          </div>
          <div>
            <dt className="text-ink-sub">수입 총계</dt>
            <dd className="num mt-0.5 text-sm font-bold">{num(incomeTotal)}원</dd>
          </div>
          <div>
            <dt className="text-ink-sub">미배정 잔액</dt>
            <dd className={`num mt-0.5 text-sm font-bold ${unassigned < 0 ? 'text-over' : 'text-save'}`}>{num(unassigned)}원</dd>
          </div>
        </dl>
        {unassigned < 0 && <p className="mt-2 text-sm font-semibold text-over" role="alert">배정 합계가 수입 총계를 {num(-unassigned)}원 넘습니다.</p>}
        {TEAMS.some((t) => parseAmount(values[t.id] ?? '0') < planned[t.id]) && (
          <p className="mt-2 text-xs text-ink-sub">차이가 빨간 팀은 항목 편성 합계가 배정 예산보다 많습니다.</p>
        )}
        <button type="submit" className="sr-only">저장</button>
      </form>
    </Modal>
  );
}
