'use client';

import { ClipboardPaste, Copy, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { accountKey, getAccount, groupedAccounts } from '@/lib/accounts';
import { confirmedBudget } from '@/lib/calc';
import { num } from '@/lib/format';
import { blankItem } from '@/lib/items';
import { parsePastedItems } from '@/lib/paste';
import { getTeam, TEAMS, withAlpha } from '@/lib/teams';
import { TEAM_TEMPLATES } from '@/lib/templates';
import { FUNDS, type BudgetItem } from '@/lib/types';
import { ProgressBar } from '../../ui/ProgressBar';
import { AmountCell, focusCell, SelectCell, TextCell } from '../cells';
import type { StepProps } from './types';

const GRID = 'plan';
const HANG_GROUPS = groupedAccounts().map((g) => ({
  label: g.label,
  options: g.options.map((a) => ({ value: accountKey(a), label: a.hang })),
}));

function PasteBox({ onAdd, onClose }: { onAdd: (rows: ReturnType<typeof parsePastedItems>) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const rows = useMemo(() => parsePastedItems(text), [text]);
  return (
    <div className="mt-3 rounded-xl border border-brand/30 bg-brand-50/50 p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-ink">엑셀·구글시트에서 붙여넣기</p>
          <p className="mt-0.5 text-xs text-ink-sub">
            열 순서: <b>세부 항목명 | 비목 | 단가 | 수량 | 단위 | 비고</b> (비목 이후는 비워도 됩니다). 여러 줄을 한 번에 복사해 붙여넣으세요.
          </p>
        </div>
        <button type="button" className="btn-icon h-8 w-8" aria-label="붙여넣기 닫기" onClick={onClose}><X className="h-4 w-4" /></button>
      </div>
      <textarea
        autoFocus
        rows={5}
        className="input num mt-2 font-mono text-xs"
        placeholder={'세부 항목명 ⇥ 비목 ⇥ 단가 ⇥ 수량 ⇥ 단위 ⇥ 비고\n(엑셀에서 여러 줄을 복사해 그대로 붙여넣으세요)'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="붙여넣을 표"
      />
      {rows.length > 0 && (
        <div className="mt-2 max-h-48 overflow-auto rounded-lg border border-line bg-white">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-left text-ink-sub">
                <th className="px-2 py-1.5">항목명</th>
                <th className="px-2 py-1.5">비목</th>
                <th className="px-2 py-1.5 text-right">단가</th>
                <th className="px-2 py-1.5 text-right">수량</th>
                <th className="px-2 py-1.5 text-right">예산액</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-2 py-1">{r.name}</td>
                  <td className={`px-2 py-1 ${r.hang ? '' : 'text-amber-700'}`}>{r.hang ? getAccount(r.hang).hang : r.hangRaw ? `'${r.hangRaw}' 인식 못함` : '미지정'}</td>
                  <td className="num px-2 py-1 text-right">{num(r.unitPrice)}</td>
                  <td className="num px-2 py-1 text-right">{r.quantity}{r.unitLabel}</td>
                  <td className="num px-2 py-1 text-right font-semibold">{num(r.unitPrice * r.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn-primary" disabled={rows.length === 0} onClick={() => onAdd(rows)}>
          {rows.length ? `${rows.length}개 항목 추가` : '추가할 줄이 없습니다'}
        </button>
      </div>
    </div>
  );
}

export function PlanStep({ doc, act, team, setTeam, highlightId }: StepProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const info = getTeam(team);
  const items = doc.items.filter((i) => i.teamId === team);
  const allocation = doc.allocations.find((a) => a.teamId === team)?.amount ?? 0;
  const planned = items.reduce((s, i) => s + confirmedBudget(i), 0);
  const rate = allocation > 0 ? (planned / allocation) * 100 : 0;
  const counts = Object.fromEntries(TEAMS.map((t) => [t.id, doc.items.filter((i) => i.teamId === t.id).length]));

  useEffect(() => {
    if (!highlightId) return;
    const el = document.getElementById(`plan-${highlightId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightId]);

  const addRow = async (partial: Partial<BudgetItem> = {}, focusCol = 'name') => {
    const row = items.length;
    const ok = await act.saveItem(blankItem(team, partial));
    if (ok) setTimeout(() => focusCell(GRID, row, focusCol), 30);
  };

  const save = (it: BudgetItem, patch: Partial<BudgetItem>) => act.saveItem({ ...it, ...patch });

  const duplicate = (it: BudgetItem) =>
    act.saveItem(
      blankItem(team, {
        hang: it.hang, name: `${it.name} (복사)`.slice(0, 40), vendor: it.vendor, fund: it.fund,
        unitPrice: it.unitPrice, quantity: it.quantity, unitLabel: it.unitLabel, note: it.note,
      }),
    );

  const remove = (it: BudgetItem) => {
    if (!it.name.trim() && it.unitPrice === 0 && it.actualAmount === null) void act.deleteItem(it);
    else act.confirmDelete(it);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="팀 선택">
        {TEAMS.map((t) => {
          const active = t.id === team;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTeam(t.id)}
              className={`chip ${active ? 'text-white' : 'border-line bg-white text-ink hover:bg-slate-50'}`}
              style={active ? { backgroundColor: t.color, borderColor: t.color } : undefined}
            >
              {!active && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />}
              {t.name} <span className="num opacity-70">{counts[t.id]}</span>
            </button>
          );
        })}
      </div>

      <section className="card p-4 sm:p-5" style={{ borderTop: `3px solid ${info.color}` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="section-title">{info.name} 예산 편성</h2>
            <p className="mt-0.5 text-xs text-ink-sub">{info.duty}</p>
          </div>
          <div className="min-w-[220px] flex-1 sm:max-w-sm">
            <div className="flex justify-between text-xs text-ink-sub">
              <span>편성 <b className="num text-ink">{num(planned)}</b> / 배정 <b className="num text-ink">{num(allocation)}</b>원</span>
              <span className={`num font-bold ${planned > allocation ? 'text-over' : ''}`}>
                {allocation > 0 ? `${rate.toFixed(1)}%` : '배정 전'}
              </span>
            </div>
            <div className="mt-1.5"><ProgressBar value={allocation > 0 ? rate : 0} color={info.color} label={`${info.name} 편성률`} /></div>
            {allocation > 0 && planned > allocation && <p className="mt-1 text-xs font-semibold text-over">배정보다 {num(planned - allocation)}원 많이 편성했습니다.</p>}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-ink-sub">자주 쓰는 항목</span>
          {TEAM_TEMPLATES[team].map((t) => (
            <button
              key={t.name}
              type="button"
              className="chip min-h-[32px] border-dashed px-2.5 text-xs text-ink-sub hover:text-ink"
              style={{ borderColor: withAlpha(info.color, 0.5) }}
              onClick={() => addRow({ name: t.name, hang: t.hang, unitLabel: t.unitLabel }, 'unitPrice')}
            >
              <Plus className="h-3 w-3" /> {t.name}
            </button>
          ))}
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[1220px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="th w-10 text-center">#</th>
                <th className="th w-40">비목(항)</th>
                <th className="th min-w-[220px]">세부 항목명</th>
                <th className="th w-36">거래처</th>
                <th className="th w-32">재원</th>
                <th className="th w-32 text-right">단가(원)</th>
                <th className="th w-20 text-right">수량</th>
                <th className="th w-16">단위</th>
                <th className="th w-32 text-right">예산액(원)</th>
                <th className="th w-36">비고</th>
                <th className="th w-20" aria-label="관리" />
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={11} className="td py-10 text-center text-ink-sub">
                    {info.name}의 항목이 아직 없습니다. 위의 자주 쓰는 항목을 누르거나 &lsquo;+ 줄 추가&rsquo;, &lsquo;엑셀 붙여넣기&rsquo;로 시작하세요.
                  </td>
                </tr>
              )}
              {items.map((it, row) => {
                const missing = !it.hang || !it.name.trim() || it.unitPrice <= 0;
                return (
                  <tr key={it.id} id={`plan-${it.id}`} className={`${highlightId === it.id ? 'row-flash' : ''}`}>
                    <td className={`td num text-center text-xs ${missing ? 'text-amber-600' : 'text-ink-mute'}`} title={missing ? '비목·항목명·단가를 채워 주세요' : undefined}>
                      {missing ? '!' : row + 1}
                    </td>
                    <td className="td p-1">
                      <SelectCell grid={GRID} row={row} col="hang" label="비목" placeholder="비목 선택" value={it.hang} groups={HANG_GROUPS} onCommit={(hang) => save(it, { hang })} />
                    </td>
                    <td className="td p-1">
                      <TextCell grid={GRID} row={row} col="name" label="세부 항목명" maxLength={40} value={it.name} placeholder="무엇을 사나요?" onCommit={(name) => save(it, { name: name.trim() })} />
                    </td>
                    <td className="td p-1">
                      <TextCell grid={GRID} row={row} col="vendor" label="거래처" value={it.vendor} placeholder="거래처" onCommit={(vendor) => save(it, { vendor: vendor.trim() })} />
                    </td>
                    <td className="td p-1">
                      <SelectCell grid={GRID} row={row} col="fund" label="재원" value={it.fund} options={FUNDS.map((f) => ({ value: f, label: f }))} onCommit={(fund) => save(it, { fund })} />
                    </td>
                    <td className="td p-1">
                      <AmountCell grid={GRID} row={row} col="unitPrice" label="단가" value={it.unitPrice} onCommit={(v) => save(it, { unitPrice: v ?? 0 })} />
                    </td>
                    <td className="td p-1">
                      <AmountCell grid={GRID} row={row} col="quantity" label="수량" value={it.quantity} placeholder="1" onCommit={(v) => save(it, { quantity: Math.max(1, v ?? 1) })} />
                    </td>
                    <td className="td p-1">
                      <TextCell grid={GRID} row={row} col="unitLabel" label="단위" value={it.unitLabel} placeholder="개" onCommit={(unitLabel) => save(it, { unitLabel: unitLabel.trim() })} />
                    </td>
                    <td className="td num text-right font-bold">
                      {num(it.unitPrice * it.quantity)}
                      {it.revisedAmount !== null && <span className="block text-[10px] font-semibold text-indigo-700">추경 {num(it.revisedAmount)}</span>}
                    </td>
                    <td className="td p-1">
                      <TextCell grid={GRID} row={row} col="note" label="비고" value={it.note} onCommit={(note) => save(it, { note })} onLastRowEnter={() => addRow()} />
                    </td>
                    <td className="td whitespace-nowrap p-1 text-center">
                      <button type="button" className="btn-icon h-8 w-8" aria-label={`${it.name || '항목'} 복제`} title="복제" onClick={() => duplicate(it)}>
                        <Copy className="h-4 w-4" />
                      </button>
                      <button type="button" className="btn-icon h-8 w-8 hover:text-over" aria-label={`${it.name || '항목'} 삭제`} title="삭제" onClick={() => remove(it)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {items.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-bold">
                  <td className="border-t-2 border-slate-300 px-3 py-2.5" colSpan={8}>{info.name} 소계 <span className="num text-xs font-normal text-ink-sub">{items.length}건</span></td>
                  <td className="num border-t-2 border-slate-300 px-3 py-2.5 text-right">{num(planned)}</td>
                  <td className="border-t-2 border-slate-300" colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => addRow()}>
            <Plus className="h-4 w-4" /> 줄 추가
          </button>
          <button type="button" className={pasteOpen ? 'btn-primary' : 'btn-secondary'} onClick={() => setPasteOpen((v) => !v)}>
            <ClipboardPaste className="h-4 w-4" /> 엑셀 붙여넣기
          </button>
          <p className="self-center text-xs text-ink-sub">칸을 벗어나면 자동 저장 · Enter 아래 칸 이동 · 마지막 줄 비고에서 Enter 새 줄</p>
        </div>
        {pasteOpen && (
          <PasteBox
            onClose={() => setPasteOpen(false)}
            onAdd={async (rows) => {
              const ok = await act.saveItems(
                rows.map((r) => blankItem(team, { name: r.name, hang: r.hang, unitPrice: r.unitPrice, quantity: r.quantity, unitLabel: r.unitLabel, note: r.note })),
              );
              if (ok) {
                act.toast(`${info.name}에 ${rows.length}개 항목을 추가했습니다`);
                setPasteOpen(false);
              }
            }}
          />
        )}
      </section>
    </div>
  );
}
