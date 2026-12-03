'use client';

import { Plus, X } from 'lucide-react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { num } from '@/lib/format';

export interface SheetRow {
  id: string;
  jang: string;
  /** 관: 목록에서 고른 값이거나 직접 적은 사업명 */
  gwan: string;
  /** 항 (선택값) */
  hang: string;
  hangHint: string;
  student: number;
  nonStudent: number;
  total: number;
  /** 이 단계 금액이 비어 있음 */
  empty: boolean;
  /** 추경이 비어 예산안 금액을 보여 주는 중 */
  inherited: boolean;
  summary: string;
  splitText: string;
  /** 비고 칸 (품의 버튼 등) */
  extra?: ReactNode;
}

interface Props {
  title: string;
  grid: string;
  rows: SheetRow[];
  jangs: string[];
  /** 장에서 고를 관. null이면 직접 입력 */
  gwanChoices: (jang: string) => string[] | null;
  hangChoices: (jang: string, gwan: string) => { hang: string; description: string }[];
  addGroupLabel: string;
  highlightId?: string | null;
  onPatchGroup: (rows: SheetRow[], p: { jang?: string; gwan?: string }) => void;
  onHang: (row: SheetRow, hang: string) => void;
  onOpenBasis: (row: SheetRow) => void;
  onAddRow: (group: SheetRow[]) => void;
  onAddGroup: () => void;
  onDelete: (row: SheetRow) => void;
}

const sel =
  'w-full cursor-pointer rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-50';

function Amt({ v, strong, muted }: { v: number; strong?: boolean; muted?: boolean }) {
  return <span className={`num ${strong ? 'font-bold' : ''} ${muted ? 'text-ink-mute' : 'text-ink'}`}>{v ? num(v) : '—'}</span>;
}

/** 관(사업명) 직접 입력 칸: 벗어날 때 저장 */
function GwanInput({ value, onCommit, label }: { value: string; onCommit: (v: string) => void; label: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      data-col="gwan"
      className={`${sel} cursor-text font-medium text-ink placeholder:font-normal placeholder:text-ink-mute`}
      placeholder="사업명"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() !== value && onCommit(draft.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(value);
      }}
    />
  );
}

export function LedgerSection(p: Props) {
  // 장+관이 같은 줄끼리 한 묶음 (처음 나온 순서), 관이 빈 줄은 각자 한 묶음
  const groups: { key: string; rows: SheetRow[] }[] = [];
  const byKey = new Map<string, (typeof groups)[number]>();
  for (const r of p.rows) {
    const key = r.gwan.trim() ? `${r.jang}|${r.gwan.trim()}` : `id:${r.id}`;
    let g = byKey.get(key);
    if (!g) {
      g = { key, rows: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.rows.push(r);
  }
  const sum = (rows: SheetRow[]) =>
    rows.reduce((s, r) => ({ s: s.s + r.student, n: s.n + r.nonStudent, t: s.t + r.total }), { s: 0, n: 0, t: 0 });
  const total = sum(p.rows);

  return (
    <section aria-label={p.title} className="flex flex-col gap-2">
      <div className="flex items-end justify-between">
        <h2 className="text-lg font-bold text-ink">{p.title}</h2>
        <span className="num text-sm text-ink-sub">{total.t ? `${num(total.t)}원` : '—원'}</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[1080px] table-fixed border-collapse text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold text-ink-sub">
            <tr>
              <th className="w-[128px] px-3 py-2.5">장</th>
              <th className="w-[160px] px-3 py-2.5">관</th>
              <th className="w-[160px] px-3 py-2.5">항</th>
              <th className="w-[104px] px-3 py-2.5 text-right">학생회비</th>
              <th className="w-[104px] px-3 py-2.5 text-right">비학생회비</th>
              <th className="w-[104px] px-3 py-2.5 text-right">전체</th>
              <th className="px-3 py-2.5">산출근거</th>
              <th className="w-[96px] px-3 py-2.5">비고</th>
              <th className="w-9" aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-sm text-ink-sub">
                  아직 적은 내용이 없습니다. 아래 <b className="text-ink">{p.addGroupLabel}</b> 버튼을 눌러 시작하세요.
                </td>
              </tr>
            )}
            {groups.map((g) => {
              const first = g.rows[0];
              const choices = first.jang ? p.gwanChoices(first.jang) : [];
              const hangs = p.hangChoices(first.jang, first.gwan);
              const sub = sum(g.rows);
              const span = g.rows.length + 1;
              const name = first.gwan || '새 관';
              return (
                <Fragment key={g.key}>
                  {g.rows.map((r, k) => (
                    <tr key={r.id} id={`row-${r.id}`} className={`border-t border-line align-top transition-colors ${p.highlightId === r.id ? 'bg-amber-50' : ''}`}>
                      {k === 0 && (
                        <td rowSpan={span} className="border-r border-line px-1.5 py-1.5">
                          <select
                            aria-label={`${name} 장`}
                            data-col="jang"
                            className={`${sel} ${first.jang ? 'text-ink' : 'text-ink-mute'}`}
                            value={first.jang}
                            onChange={(e) => p.onPatchGroup(g.rows, { jang: e.target.value })}
                          >
                            <option value="">고르기</option>
                            {p.jangs.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </td>
                      )}
                      {k === 0 && (
                        <td rowSpan={span} className="border-r border-line px-1.5 py-1.5">
                          {choices === null ? (
                            <GwanInput label={`${p.title} 관(사업명)`} value={first.gwan} onCommit={(v) => p.onPatchGroup(g.rows, { gwan: v })} />
                          ) : (
                            <select
                              aria-label={`${name} 관`}
                              data-col="gwan"
                              disabled={!first.jang}
                              className={`${sel} ${first.gwan ? 'text-ink' : 'text-ink-mute'}`}
                              value={first.gwan}
                              onChange={(e) => p.onPatchGroup(g.rows, { gwan: e.target.value })}
                            >
                              <option value="">{first.jang ? '고르기' : '장 먼저'}</option>
                              {choices.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          )}
                        </td>
                      )}
                      <td className="px-1.5 py-1.5">
                        <select
                          aria-label={`${name} 항`}
                          data-col="hang"
                          disabled={!hangs.length}
                          className={`${sel} ${r.hang ? 'text-ink' : 'text-ink-mute'}`}
                          value={r.hang}
                          onChange={(e) => e.target.value && p.onHang(r, e.target.value)}
                        >
                          <option value="">{hangs.length ? '고르기' : !first.jang ? '장 먼저' : '관 먼저'}</option>
                          {hangs.map((h) => <option key={h.hang} value={h.hang}>{h.hang}</option>)}
                        </select>
                        {r.hangHint && <p className="truncate px-2 text-[11px] text-ink-mute" title={r.hangHint}>{r.hangHint}</p>}
                      </td>
                      {([
                        ['학생회비', r.student],
                        ['비학생회비', r.nonStudent],
                      ] as const).map(([label, v]) => (
                        <td key={label} className="px-1.5 py-1.5 text-right">
                          <button
                            type="button"
                            aria-label={`${name} ${r.hang || ''} ${label}`}
                            className="w-full rounded-md px-2 py-1.5 text-right hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                            onClick={() => p.onOpenBasis(r)}
                          >
                            <Amt v={v} muted={r.inherited} />
                          </button>
                        </td>
                      ))}
                      <td className="px-3 py-3 text-right"><Amt v={r.total} strong muted={r.inherited} /></td>
                      <td className="px-1.5 py-1.5">
                        <button
                          type="button"
                          aria-label={`${name} ${r.hang || ''} 산출근거`}
                          className="w-full rounded-md px-2 py-1.5 text-left hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          onClick={() => p.onOpenBasis(r)}
                        >
                          {r.summary ? (
                            <>
                              <span className={`block truncate text-sm ${r.inherited ? 'text-ink-mute' : 'text-ink'}`}>{r.summary}</span>
                              <span className="num block truncate text-[11px] text-ink-mute">{r.inherited ? `예산안 그대로 · ${r.splitText}` : r.splitText}</span>
                            </>
                          ) : (
                            <span className="text-sm text-brand/80">내역 적기</span>
                          )}
                        </button>
                      </td>
                      <td className="px-1.5 py-2">{r.extra}</td>
                      <td className="px-1 py-2.5 text-center">
                        <button type="button" aria-label={`${name} ${r.hang || ''} 줄 삭제`} className="rounded p-1 text-ink-mute hover:bg-red-50 hover:text-over" onClick={() => p.onDelete(r)}>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-line bg-slate-50/60">
                    <td className="px-3 py-2">
                      <span className="mr-2 font-semibold text-ink">부분계</span>
                      <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => p.onAddRow(g.rows)}>
                        + 항 추가
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right"><Amt v={sub.s} /></td>
                    <td className="px-3 py-2 text-right"><Amt v={sub.n} /></td>
                    <td className="px-3 py-2 text-right"><Amt v={sub.t} strong /></td>
                    <td colSpan={3} />
                  </tr>
                </Fragment>
              );
            })}
            <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold">
              <td colSpan={3} className="px-3 py-2.5 text-ink">총계</td>
              <td className="px-3 py-2.5 text-right"><Amt v={total.s} strong /></td>
              <td className="px-3 py-2.5 text-right"><Amt v={total.n} strong /></td>
              <td className="px-3 py-2.5 text-right"><Amt v={total.t} strong /></td>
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
