'use client';

import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { basisTotal } from '@/lib/basis';
import { num } from '@/lib/format';
import type { Fund } from '@/lib/types';
import { AmountCell, SelectCell, TextCell } from '../admin/cells';

export interface SheetRow {
  id: string;
  /** 관(사업명). 같은 값끼리 한 묶음 */
  group: string;
  jang: string;
  hang: string;
  hangHint: string;
  fund: Fund;
  /** 현재 단계 금액 (null = 비어 있음) */
  amount: number | null;
  /** 비어 있을 때 회색으로 보여 줄 값 (추경: 예산안 금액) */
  fallback: number | null;
  basis: string;
  note: string;
  extra?: ReactNode;
  incomplete?: boolean;
}

export type RowPatch = Partial<{ hang: string; fund: Fund; amount: number | null; basis: string; note: string }>;

type OptionGroup = { label: string; options: { value: string; label: string }[] };

interface Props {
  title: string;
  grid: string;
  rows: SheetRow[];
  jangOptions: string[];
  /** 없으면 항 열을 그리지 않는다 (수입) */
  hangOptions?: (jang: string) => OptionGroup[];
  groupPlaceholder: string;
  addGroupLabel: string;
  addRowLabel: string;
  highlightId?: string | null;
  onPatch: (row: SheetRow, p: RowPatch) => void;
  onPatchGroup: (rows: SheetRow[], p: { group?: string; jang?: string }) => void;
  onAddRow: (group: string, jang: string, like: SheetRow) => void;
  onAddGroup: () => void;
  onDelete: (row: SheetRow) => void;
}

const FUND_COLS: { fund: Fund; label: string }[] = [
  { fund: '학생회비', label: '학생회비' },
  { fund: '비학생회비', label: '비학생회비' },
];

function effective(r: SheetRow): number {
  return r.amount ?? r.fallback ?? 0;
}

function sums(rows: SheetRow[]) {
  const s = { 학생회비: 0, 비학생회비: 0, total: 0 };
  for (const r of rows) {
    const v = effective(r);
    s[r.fund] += v;
    s.total += v;
  }
  return s;
}

function Sum({ v, strong }: { v: number; strong?: boolean }) {
  return <span className={`num ${strong ? 'font-bold text-ink' : 'text-ink'}`}>{v ? num(v) : '—'}</span>;
}

export function LedgerSection(p: Props) {
  const showHang = !!p.hangOptions;

  // 사업명(관)별 묶음 — 처음 나온 순서 유지, 이름이 빈 줄은 각자 한 묶음
  const groups: { key: string; name: string; rows: SheetRow[] }[] = [];
  const byKey = new Map<string, (typeof groups)[number]>();
  for (const r of p.rows) {
    const key = r.group.trim() ? `g:${r.group.trim()}` : `id:${r.id}`;
    let g = byKey.get(key);
    if (!g) {
      g = { key, name: r.group.trim(), rows: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.rows.push(r);
  }
  const total = sums(p.rows);
  let flat = -1;

  return (
    <section aria-label={p.title} className="flex flex-col gap-2">
      <div className="flex items-end justify-between">
        <h2 className="text-lg font-bold text-ink">{p.title}</h2>
        <span className="num text-sm text-ink-sub">{total.total ? `${num(total.total)}원` : '—원'}</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className={`w-full table-fixed border-collapse text-sm ${showHang ? 'min-w-[1060px]' : 'min-w-[880px]'}`}>
          <thead className="bg-slate-50 text-left text-xs font-semibold text-ink-sub">
            <tr>
              <th className="w-[124px] px-3 py-2.5">장</th>
              <th className="w-[156px] px-3 py-2.5">관</th>
              {showHang && <th className="w-[150px] px-3 py-2.5">항</th>}
              {FUND_COLS.map((c) => <th key={c.fund} className="w-[104px] px-3 py-2.5 text-right">{c.label}</th>)}
              <th className="w-[104px] px-3 py-2.5 text-right">전체</th>
              <th className="px-3 py-2.5">산출근거</th>
              <th className="w-[132px] px-3 py-2.5">비고</th>
              <th className="w-9" aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 && (
              <tr>
                <td colSpan={showHang ? 9 : 8} className="px-3 py-6 text-center text-sm text-ink-sub">
                  아직 적은 내용이 없습니다. 아래 <b className="text-ink">{p.addGroupLabel}</b>를 눌러 시작하세요.
                </td>
              </tr>
            )}
            {groups.map((g) => {
              const sub = sums(g.rows);
              const span = showHang ? g.rows.length + 1 : g.rows.length;
              const jang = g.rows[0].jang;
              return (
                <GroupRows key={g.key}>
                  {g.rows.map((r, k) => {
                    flat += 1;
                    const row = flat;
                    const bt = basisTotal(r.basis);
                    return (
                      <tr
                        key={r.id}
                        id={`row-${r.id}`}
                        className={`border-t border-line align-top ${p.highlightId === r.id ? 'bg-amber-50' : ''}`}
                      >
                        {k === 0 && (
                          <td rowSpan={span} className="border-r border-line px-1.5 py-1.5">
                            <select
                              aria-label={`${g.name || '새 사업'} 장`}
                              className={`w-full cursor-pointer rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${jang ? 'text-ink' : 'text-ink-mute'}`}
                              value={jang}
                              onChange={(e) => p.onPatchGroup(g.rows, { jang: e.target.value })}
                            >
                              <option value="">고르기</option>
                              {p.jangOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          </td>
                        )}
                        {k === 0 && (
                          <td rowSpan={span} className="border-r border-line px-1.5 py-1.5">
                            <TextCell
                              grid={p.grid}
                              row={row}
                              col="group"
                              label={`${p.title} 사업명`}
                              placeholder={p.groupPlaceholder}
                              value={g.name}
                              className="font-medium"
                              onCommit={(v) => p.onPatchGroup(g.rows, { group: v.trim() })}
                            />
                          </td>
                        )}
                        {showHang && p.hangOptions && (
                          <td className="px-1.5 py-1.5">
                            <SelectCell
                              grid={p.grid}
                              row={row}
                              col="hang"
                              label={`${g.name || '새 사업'} 항`}
                              placeholder="고르기"
                              value={r.hang}
                              groups={p.hangOptions(jang)}
                              onCommit={(v) => p.onPatch(r, { hang: v })}
                            />
                            {r.hangHint && <p className="truncate px-2 text-[11px] text-ink-mute" title={r.hangHint}>{r.hangHint}</p>}
                          </td>
                        )}
                        {FUND_COLS.map((c) => {
                          const mine = r.fund === c.fund;
                          return (
                            <td key={c.fund} className="px-1.5 py-1.5">
                              <AmountCell
                                grid={p.grid}
                                row={row}
                                col={c.fund}
                                nullable
                                label={`${g.name || '새 사업'} ${c.label}`}
                                placeholder={mine && r.fallback ? num(r.fallback) : '—'}
                                value={mine ? r.amount : null}
                                onCommit={(v) => {
                                  if (v === null || v === 0) {
                                    if (mine) p.onPatch(r, { amount: null });
                                  } else p.onPatch(r, { fund: c.fund, amount: v });
                                }}
                              />
                            </td>
                          );
                        })}
                        <td className="num px-3 py-3 text-right font-bold text-ink">{effective(r) ? num(effective(r)) : '—'}</td>
                        <td className="px-1.5 py-1.5">
                          <TextCell
                            grid={p.grid}
                            row={row}
                            col="basis"
                            label={`${g.name || '새 사업'} 산출근거`}
                            placeholder="내역 적기"
                            value={r.basis}
                            className="truncate placeholder:text-brand/70"
                            onCommit={(v) => p.onPatch(r, { basis: v })}
                          />
                          {bt > 0 && <p className="num px-2 text-[11px] text-ink-mute">합계 {num(bt)}원</p>}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <TextCell grid={p.grid} row={row} col="note" label={`${g.name || '새 사업'} 비고`} value={r.note} onCommit={(v) => p.onPatch(r, { note: v })} />
                          {r.extra}
                        </td>
                        <td className="px-1 py-2.5 text-center">
                          <button
                            type="button"
                            aria-label={`${g.name || '새 사업'} 줄 삭제`}
                            className="rounded p-1 text-ink-mute hover:bg-red-50 hover:text-over"
                            onClick={() => p.onDelete(r)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t border-line bg-slate-50/60">
                    <td colSpan={showHang ? 1 : 2} className="px-3 py-2">
                      <span className="mr-2 font-semibold text-ink">부분계</span>
                      <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => p.onAddRow(g.name, jang, g.rows[g.rows.length - 1])}>
                        + {p.addRowLabel}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right"><Sum v={sub.학생회비} /></td>
                    <td className="px-3 py-2 text-right"><Sum v={sub.비학생회비} /></td>
                    <td className="px-3 py-2 text-right"><Sum v={sub.total} strong /></td>
                    <td colSpan={3} />
                  </tr>
                </GroupRows>
              );
            })}
            <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold">
              <td colSpan={showHang ? 3 : 2} className="px-3 py-2.5 text-ink">총계</td>
              <td className="px-3 py-2.5 text-right"><Sum v={total.학생회비} strong /></td>
              <td className="px-3 py-2.5 text-right"><Sum v={total.비학생회비} strong /></td>
              <td className="px-3 py-2.5 text-right"><Sum v={total.total} strong /></td>
              <td colSpan={3} />
            </tr>
          </tbody>
        </table>
        <div className="border-t border-line bg-slate-50 p-3">
          <button type="button" className="btn-secondary bg-white" onClick={p.onAddGroup}>
            <Plus className="h-4 w-4" /> {p.addGroupLabel}
          </button>
        </div>
      </div>
    </section>
  );
}

function GroupRows({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
