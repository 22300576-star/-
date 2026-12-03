'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { num, parseAmount } from '@/lib/format';

/**
 * 스프레드시트처럼 쓰는 입력 셀들.
 * - 값은 로컬 draft로 들고 있다가 blur(또는 Enter) 때 한 번만 저장(commit)
 * - Enter: 아래 행 같은 열로 이동. 마지막 행이면 onLastRowEnter(새 행 추가)
 * - data-grid / data-row / data-col 로 위치를 찾는다
 */

interface GridPos {
  grid: string;
  row: number;
  col: string;
  onLastRowEnter?: () => void;
}

export function focusCell(grid: string, row: number, col: string): boolean {
  const el = document.querySelector<HTMLElement>(`[data-grid="${grid}"][data-row="${row}"][data-col="${col}"]`);
  if (!el) return false;
  el.focus();
  if (el instanceof HTMLInputElement) el.select();
  return true;
}

function handleEnter(e: KeyboardEvent<HTMLElement>, pos: GridPos) {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
  e.preventDefault();
  (e.currentTarget as HTMLElement).blur();
  const dir = e.shiftKey ? -1 : 1;
  const moved = focusCell(pos.grid, pos.row + dir, pos.col);
  if (!moved && dir === 1) pos.onLastRowEnter?.();
}

const cellCls =
  'block w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-ink-mute hover:border-line focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20';

export function TextCell({
  value, onCommit, placeholder, label, maxLength, autoFocus, className = '', ...pos
}: GridPos & { value: string; onCommit: (v: string) => void; placeholder?: string; label: string; maxLength?: number; autoFocus?: boolean; className?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      data-grid={pos.grid}
      data-row={pos.row}
      data-col={pos.col}
      autoFocus={autoFocus}
      className={`${cellCls} ${className}`}
      value={draft}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDraft(value);
        handleEnter(e, pos);
      }}
    />
  );
}

export function AmountCell({
  value, onCommit, placeholder = '0', label, nullable = false, ...pos
}: GridPos & { value: number | null; onCommit: (v: number | null) => void; placeholder?: string; label: string; nullable?: boolean }) {
  const show = (v: number | null) => (v === null || (v === 0 && nullable) ? '' : num(v));
  const [draft, setDraft] = useState(show(value));
  useEffect(() => setDraft(show(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      aria-label={label}
      data-grid={pos.grid}
      data-row={pos.row}
      data-col={pos.col}
      inputMode="numeric"
      className={`${cellCls} num text-right`}
      value={draft}
      placeholder={placeholder}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d]/g, '');
        setDraft(raw ? num(parseInt(raw, 10)) : '');
      }}
      onBlur={() => {
        const next = draft === '' ? (nullable ? null : 0) : parseAmount(draft);
        if (next !== value) onCommit(next);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDraft(show(value));
        handleEnter(e, pos);
      }}
    />
  );
}

export function SelectCell<T extends string>({
  value, onCommit, options, label, placeholder, groups, ...pos
}: GridPos & {
  value: T | '';
  onCommit: (v: T) => void;
  options?: { value: T; label: string }[];
  groups?: { label: string; options: { value: T; label: string }[] }[];
  label: string;
  placeholder?: string;
}) {
  return (
    <select
      aria-label={label}
      data-grid={pos.grid}
      data-row={pos.row}
      data-col={pos.col}
      className={`${cellCls} cursor-pointer pr-6 ${value ? '' : 'text-ink-mute'}`}
      value={value}
      onChange={(e) => e.target.value && onCommit(e.target.value as T)}
      onKeyDown={(e) => handleEnter(e, pos)}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      {groups?.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
