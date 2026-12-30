'use client';

import { Copy, ExternalLink, Maximize2, Trash2 } from 'lucide-react';
import { Fragment, memo, type KeyboardEvent, type ReactNode } from 'react';
import { CATEGORIES, DATE_MAX, DATE_MIN, FUNDS, METHODS, PRIORITIES, SUBTEAMS, UNITS, categoryRule, type SubteamId } from '@/lib/request/constants';
import { amountOf, invalidFields, isBlank, missingFields, orderedItems } from '@/lib/request/calc';
import { TEAM } from '@/lib/request/constants';
import { num } from '@/lib/format';
import type { ItemField, ItemPatch, RequestItem } from '@/lib/request/types';
import { DateCell, NumberCell, SelectCell, TextCell } from './cells';

export interface TableRow {
  item: RequestItem;
  /** 화면에 보이는 번호 (빈 줄은 '') */
  no: string;
  amount: number | null;
  /** 비었거나 목록 밖인 칸 (노란 표시) */
  flags: ItemField[];
}

export interface TableGroup {
  team: SubteamId;
  rows: TableRow[];
  /** 통합 목록의 세부팀 머리 줄 */
  header?: ReactNode;
}

const flagsOf = (it: RequestItem): ItemField[] => (isBlank(it) ? [] : [...missingFields(it), ...invalidFields(it)]);

/** 통합 번호(기운-001)는 엑셀 행 순서와 같다. 세부팀 화면은 1, 2, 3 */
export function buildRows(items: RequestItem[], numbering: 'integrated' | 'local'): TableRow[] {
  let k = 0;
  return orderedItems(items).map((item) => {
    const blank = isBlank(item);
    if (!blank) k += 1;
    const no = blank ? '' : numbering === 'integrated' ? `${TEAM.code}-${String(k).padStart(3, '0')}` : String(k);
    return { item, no, amount: amountOf(item), flags: flagsOf(item) };
  });
}

interface Col {
  key: ItemField | 'no' | 'amount' | 'actions';
  letter?: string;
  label: string;
  star?: boolean;
  width: number;
  accounting?: boolean;
  subteam?: boolean;
  align?: 'right';
}

const COLS: Col[] = [
  { key: 'no', letter: 'A', label: '항목번호', width: 84 },
  { key: 'subteam', letter: 'B', label: '세부팀', star: true, width: 124, subteam: true },
  { key: 'program', letter: 'C', label: '활용 프로그램', width: 150 },
  { key: 'category', letter: 'D', label: '분류', star: true, width: 116 },
  { key: 'item', letter: 'E', label: '품목(내역)', star: true, width: 200 },
  { key: 'qty', letter: 'F', label: '단위(숫자)', star: true, width: 84, align: 'right' },
  { key: 'unit', letter: 'G', label: '단위명', width: 80 },
  { key: 'unitPrice', letter: 'H', label: '단가(숫자)', star: true, width: 112, align: 'right' },
  { key: 'shipping', letter: 'I', label: '배송비', width: 96, align: 'right' },
  { key: 'amount', letter: 'J', label: '요청금액(자동)', width: 124, align: 'right' },
  { key: 'basis', letter: 'K', label: '산출근거', star: true, width: 240 },
  { key: 'priority', letter: 'L', label: '중요도', star: true, width: 84 },
  { key: 'method', letter: 'M', label: '지출 방법', star: true, width: 124 },
  { key: 'needDate', letter: 'N', label: '지출 필요일', star: true, width: 150 },
  { key: 'vendor', letter: 'O', label: '거래 업체', width: 136 },
  { key: 'note', letter: 'P', label: '링크·비고', width: 190 },
  { key: 'approved', letter: 'Q', label: '승인액', width: 112, accounting: true, align: 'right' },
  { key: 'fund', letter: 'R', label: '재원', width: 100, accounting: true },
  { key: 'adjustReason', letter: 'S', label: '조정 사유', width: 180, accounting: true },
  { key: 'actions', label: '', width: 112 },
];

const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);
const CATEGORY_TITLES = Object.fromEntries(CATEGORIES.map((c) => [c.name, c.rule]));
const SUBTEAM_NAMES = SUBTEAMS.map((s) => s.name);

/** Enter: 아래 줄 같은 칸으로 (엑셀처럼) */
function moveDown(e: KeyboardEvent<HTMLElement>) {
  const el = e.currentTarget;
  const col = el.dataset.col;
  let tr = el.closest('tr')?.nextElementSibling as HTMLElement | null;
  while (tr && !tr.hasAttribute('data-row')) tr = tr.nextElementSibling as HTMLElement | null;
  const next = tr && col ? tr.querySelector<HTMLElement>(`[data-col="${col}"]`) : null;
  if (next) next.focus();
  else el.blur();
}

export const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

interface RowProps {
  row: TableRow;
  showSubteam: boolean;
  showAccounting: boolean;
  readOnly: boolean;
  highlight: boolean;
  /** 지울 줄 고르기 네모 */
  selectable: boolean;
  checked: boolean;
  onToggle?: (id: string) => void;
  onPatch: (id: string, patch: ItemPatch) => void;
  onDelete: (item: RequestItem) => void;
  onDuplicate: (item: RequestItem) => void;
  onOpen: (item: RequestItem) => void;
}

const RowView = memo(function RowView({ row, showSubteam, showAccounting, readOnly, highlight, selectable, checked, onToggle, onPatch, onDelete, onDuplicate, onOpen }: RowProps) {
  const it = row.item;
  const set = (patch: ItemPatch) => onPatch(it.id, patch);
  const flag = (f: ItemField) => (row.flags.includes(f) ? 'bg-amber-50' : '');
  const name = it.item.trim() || '새 항목';
  const L = (col: string) => `${row.no || '새'}번 ${col}`;
  const common = { disabled: readOnly, onEnter: moveDown };
  return (
    <tr id={`row-${it.id}`} data-row="" className={`border-t border-line ${checked ? 'bg-petal-50/50' : ''} ${highlight ? 'row-flash' : ''}`}>
      <td className={`sticky left-0 z-[1] border-r border-line px-2 py-1 ${checked ? 'bg-petal-50' : 'bg-white'}`}>
        {selectable ? (
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#2D317E]"
              checked={checked}
              onChange={() => onToggle?.(it.id)}
              aria-label={`${row.no ? `${row.no}번` : '새'} 줄 고르기`}
            />
            <span className="num flex-1 text-center text-xs font-semibold text-ink-sub">{row.no || '—'}</span>
          </label>
        ) : (
          <span className="num block text-center text-xs font-semibold text-ink-sub">{row.no || '—'}</span>
        )}
      </td>
      {showSubteam && (
        <td className="px-1 py-1">
          <SelectCell
            label={L('세부팀')}
            dataCol="subteam"
            value={SUBTEAMS.find((s) => s.id === it.subteam)?.name ?? ''}
            options={SUBTEAM_NAMES}
            onCommit={(v) => {
              const id = SUBTEAMS.find((s) => s.name === v)?.id;
              if (id && id !== it.subteam) set({ subteam: id });
            }}
            {...common}
          />
        </td>
      )}
      <td className="px-1 py-1">
        <TextCell label={L('활용 프로그램')} dataCol="program" value={it.program} onCommit={(v) => set({ program: v })} placeholder="예: 밤나눔" {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('category')}`}>
        <SelectCell label={L('분류')} dataCol="category" value={it.category} options={CATEGORY_NAMES} titles={CATEGORY_TITLES} onCommit={(v) => set({ category: v })} {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('item')}`}>
        <TextCell label={L('품목')} dataCol="item" value={it.item} onCommit={(v) => set({ item: v })} placeholder="예: 생수 500ml" {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('qty')}`}>
        <NumberCell label={L('단위(숫자)')} dataCol="qty" value={it.qty} onCommit={(v) => set({ qty: v })} {...common} />
      </td>
      <td className="px-1 py-1">
        <TextCell label={L('단위명')} dataCol="unit" value={it.unit} list="unit-options" maxLength={20} onCommit={(v) => set({ unit: v })} placeholder="개" {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('unitPrice')}`}>
        <NumberCell label={L('단가')} dataCol="unitPrice" value={it.unitPrice} onCommit={(v) => set({ unitPrice: v })} {...common} />
      </td>
      <td className="px-1 py-1">
        <NumberCell label={L('배송비')} dataCol="shipping" value={it.shipping} onCommit={(v) => set({ shipping: v })} {...common} />
      </td>
      <td className="bg-slate-50 px-3 py-1 text-right">
        <span className={`num text-sm font-semibold ${row.amount === null ? 'text-ink-mute' : 'text-ink'}`}>{row.amount === null ? '—' : num(row.amount)}</span>
      </td>
      <td className={`px-1 py-1 ${flag('basis')}`}>
        <TextCell label={L('산출근거')} dataCol="basis" value={it.basis} maxLength={1000} onCommit={(v) => set({ basis: v })} placeholder="예: 참가자 120명 × 1병" {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('priority')}`}>
        <SelectCell label={L('중요도')} dataCol="priority" value={it.priority} options={PRIORITIES} onCommit={(v) => set({ priority: v })} {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('method')}`}>
        <SelectCell label={L('지출 방법')} dataCol="method" value={it.method} options={METHODS} onCommit={(v) => set({ method: v })} {...common} />
      </td>
      <td className={`px-1 py-1 ${flag('needDate')}`}>
        <DateCell label={L('지출 필요일')} dataCol="needDate" value={it.needDate} min={DATE_MIN} max={DATE_MAX} onCommit={(v) => set({ needDate: v })} {...common} />
      </td>
      <td className="px-1 py-1">
        <TextCell label={L('거래 업체')} dataCol="vendor" value={it.vendor} onCommit={(v) => set({ vendor: v })} {...common} />
      </td>
      <td className="px-1 py-1">
        <div className="flex items-center gap-0.5">
          <TextCell label={L('링크·비고')} dataCol="note" value={it.note} maxLength={1000} onCommit={(v) => set({ note: v })} {...common} />
          {isUrl(it.note) && (
            <a href={it.note.trim()} target="_blank" rel="noreferrer noopener" className="btn-icon h-8 w-8 shrink-0" aria-label={`${name} 링크 열기`}>
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </td>
      {showAccounting && (
        <>
          <td className="bg-[#EEF4FC] px-1 py-1">
            <NumberCell label={L('승인액')} dataCol="approved" value={it.approved} onCommit={(v) => set({ approved: v })} {...common} />
          </td>
          <td className={`bg-[#EEF4FC] px-1 py-1 ${it.method === '선결제 필수' && it.fund === 'OT비' ? 'ring-2 ring-inset ring-amber-400' : ''}`}>
            <SelectCell label={L('재원')} dataCol="fund" value={it.fund} options={FUNDS} onCommit={(v) => set({ fund: v })} {...common} />
          </td>
          <td className="bg-[#EEF4FC] px-1 py-1">
            <TextCell label={L('조정 사유')} dataCol="adjustReason" value={it.adjustReason} maxLength={500} onCommit={(v) => set({ adjustReason: v })} {...common} />
          </td>
        </>
      )}
      <td className="px-1 py-1">
        <div className="flex items-center justify-end gap-0.5">
          <button type="button" className="btn-icon h-8 w-8" onClick={() => onOpen(it)} aria-label={`${name} 자세히`} title="자세히">
            <Maximize2 className="h-4 w-4" />
          </button>
          {!readOnly && (
            <>
              <button type="button" className="btn-icon h-8 w-8" onClick={() => onDuplicate(it)} aria-label={`${name} 복제`} title="아래에 복제">
                <Copy className="h-4 w-4" />
              </button>
              <button type="button" className="btn-icon h-8 w-8 hover:text-over" onClick={() => onDelete(it)} aria-label={`${name} 삭제`} title="삭제">
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
});

interface Props {
  groups: TableGroup[];
  showSubteam: boolean;
  showAccounting: boolean;
  readOnly?: boolean;
  highlightId?: string | null;
  onPatch: (id: string, patch: ItemPatch) => void;
  onDelete: (item: RequestItem) => void;
  onDuplicate: (item: RequestItem) => void;
  onOpen: (item: RequestItem) => void;
  /** 지울 줄 고르기 (넘기지 않거나 읽기 전용이면 네모를 안 보인다) */
  selected?: ReadonlySet<string>;
  onToggle?: (id: string) => void;
  onToggleAll?: (ids: string[], on: boolean) => void;
  empty?: ReactNode;
  caption: string;
}

export function RequestTable({
  groups, showSubteam, showAccounting, readOnly = false, highlightId, empty, caption, selected, onToggle, onToggleAll, ...handlers
}: Props) {
  const selectable = !readOnly && !!selected && !!onToggle;
  const cols = COLS.filter((c) => (!c.subteam || showSubteam) && (!c.accounting || showAccounting)).map((c) =>
    c.key === 'no' && selectable ? { ...c, width: showSubteam ? 112 : 96 } : c,
  );
  const width = cols.reduce((a, c) => a + c.width, 0);
  const rows = groups.flatMap((g) => g.rows);
  const ids = rows.map((r) => r.item.id);
  const picked = selectable ? ids.filter((id) => selected.has(id)).length : 0;
  const allPicked = picked > 0 && picked === ids.length;
  const priced = rows.filter((r) => r.amount !== null);
  const total = priced.reduce((a, r) => a + (r.amount as number), 0);
  const approved = rows.reduce((a, r) => a + (r.item.approved ?? 0), 0);
  const counted = rows.filter((r) => r.no).length;
  const amountAt = cols.findIndex((c) => c.key === 'amount');
  const approvedAt = cols.findIndex((c) => c.key === 'approved');

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <datalist id="unit-options">
        {UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <table className="w-full border-collapse text-sm" style={{ minWidth: width }}>
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {cols.map((c) => (
            <col key={c.key} style={{ width: c.width }} />
          ))}
        </colgroup>
        <thead>
          {showAccounting && (
            <tr className="text-[11px] font-bold">
              <th colSpan={approvedAt} className="bg-slate-100 px-3 py-1 text-left text-ink-sub">세부팀 작성</th>
              <th colSpan={3} className="bg-[#DCE8F7] px-3 py-1 text-left text-[#2B4C7E]">본부 회계 작성</th>
              <th className="bg-slate-100" />
            </tr>
          )}
          <tr>
            {cols.map((c, i) => (
              <th
                key={c.key}
                scope="col"
                className={`whitespace-nowrap px-2 py-2 text-[12.5px] font-bold ${
                  c.accounting ? 'bg-[#DCE8F7] text-[#2B4C7E]' : 'bg-slate-100 text-ink-sub'
                } ${c.align === 'right' ? 'text-right' : 'text-left'} ${i === 0 ? 'sticky left-0 z-[2] border-r border-line text-center' : ''}`}
              >
                {c.key === 'no' && selectable ? (
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 cursor-pointer accent-[#2D317E]"
                      checked={allPicked}
                      disabled={!ids.length}
                      ref={(el) => {
                        if (el) el.indeterminate = picked > 0 && !allPicked;
                      }}
                      onChange={(e) => onToggleAll?.(ids, e.target.checked)}
                      aria-label="모든 줄 고르기"
                    />
                    <span className="flex-1 text-center">
                      <span className="mr-1 text-[10px] font-semibold text-ink-mute">{c.letter}</span>
                      {c.label}
                    </span>
                  </label>
                ) : (
                  <>
                    {c.letter && <span className="mr-1 text-[10px] font-semibold text-ink-mute">{c.letter}</span>}
                    {c.label}
                    {c.star && <span className="ml-0.5 text-petal-600">★</span>}
                  </>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.team}>
              {g.header && (
                <tr className="border-t border-line bg-petal-50/60">
                  <th colSpan={cols.length} scope="colgroup" className="px-0 py-0 text-left font-normal">
                    <div className="sticky left-0 inline-flex max-w-[100vw] items-center gap-2 px-3 py-2">{g.header}</div>
                  </th>
                </tr>
              )}
              {g.rows.map((r) => (
                <RowView
                  key={r.item.id}
                  row={r}
                  showSubteam={showSubteam}
                  showAccounting={showAccounting}
                  readOnly={readOnly}
                  highlight={highlightId === r.item.id}
                  selectable={selectable}
                  checked={selectable && selected.has(r.item.id)}
                  onToggle={onToggle}
                  {...handlers}
                />
              ))}
            </Fragment>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={cols.length} className="px-4 py-10 text-center text-sm text-ink-sub">
                <div className="sticky left-0 inline-block max-w-[calc(100vw-4rem)]">{empty ?? '아직 적은 항목이 없습니다.'}</div>
              </td>
            </tr>
          )}
        </tbody>
        {rows.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-line bg-slate-50 font-bold">
              <td className="sticky left-0 z-[1] border-r border-line bg-slate-50 px-2 py-2.5 text-center text-xs text-ink-sub">합계</td>
              <td colSpan={amountAt - 1} className="px-3 py-2.5 text-sm text-ink-sub">
                <span className="num">{counted}건</span>
              </td>
              <td className="num px-3 py-2.5 text-right text-ink">{num(total)}</td>
              {showAccounting ? (
                <>
                  <td colSpan={approvedAt - amountAt - 1} />
                  <td className="num bg-[#EEF4FC] px-3 py-2.5 text-right text-ink">{num(approved)}</td>
                  <td colSpan={cols.length - approvedAt - 1} className="bg-[#EEF4FC]" />
                </>
              ) : (
                <td colSpan={cols.length - amountAt - 1} />
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export const categoryHint = categoryRule;
