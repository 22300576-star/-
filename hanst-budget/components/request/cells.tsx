'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

/** 표 칸 안의 입력: 테두리 없이 칸을 채우고, 포커스 때만 테두리 */
export const gridField =
  'block h-9 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 text-sm text-ink placeholder:text-ink-mute/70 hover:border-line focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-default disabled:text-ink disabled:hover:border-transparent';

interface Base {
  label: string;
  className?: string;
  disabled?: boolean;
  dataCol?: string;
  /** Enter: 기본은 입력을 끝내고, 표에서는 아래 줄로 */
  onEnter?: (e: KeyboardEvent<HTMLElement>) => void;
}

const enterDone = (e: KeyboardEvent<HTMLInputElement>, onEnter?: Base['onEnter']) => {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return false;
  e.preventDefault();
  if (onEnter) onEnter(e);
  else e.currentTarget.blur();
  return true;
};

/** 글자 칸: 벗어나거나 Enter를 누를 때 저장, Esc는 되돌리기 */
export function TextCell({
  value, onCommit, placeholder, list, maxLength = 300, ...p
}: Base & { value: string; onCommit: (v: string) => void; placeholder?: string; list?: string; maxLength?: number }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  return (
    <input
      aria-label={p.label}
      data-col={p.dataCol}
      className={p.className ?? gridField}
      value={draft}
      list={list}
      maxLength={maxLength}
      placeholder={placeholder}
      disabled={p.disabled}
      onFocus={() => (focused.current = true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        focused.current = false;
        const v = draft.trim();
        if (v !== value) onCommit(v);
        if (v !== draft) setDraft(v);
      }}
      onKeyDown={(e) => {
        if (enterDone(e, p.onEnter)) return;
        if (e.key === 'Escape') {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export const fmtNumber = (n: number | null) =>
  n === null ? '' : n.toLocaleString('ko-KR', { maximumFractionDigits: 2 });

/** 숫자 칸: 평소엔 1,000 단위 쉼표, 고칠 땐 숫자만. 숫자가 아니면 되돌린다 */
export function NumberCell({
  value, onCommit, placeholder, ...p
}: Base & { value: number | null; onCommit: (v: number | null) => void; placeholder?: string }) {
  const [draft, setDraft] = useState(fmtNumber(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(fmtNumber(value));
  }, [value]);
  const commit = () => {
    const s = draft.replace(/[,\s원₩]/g, '');
    if (s === '') {
      if (value !== null) onCommit(null);
      setDraft('');
      return;
    }
    if (!/^\d+(\.\d+)?$/.test(s)) {
      setDraft(fmtNumber(value));
      return;
    }
    const n = Number(s);
    if (n !== value) onCommit(n);
    setDraft(fmtNumber(n));
  };
  return (
    <input
      aria-label={p.label}
      data-col={p.dataCol}
      inputMode="decimal"
      className={`${p.className ?? gridField} num text-right`}
      value={draft}
      placeholder={placeholder}
      disabled={p.disabled}
      onFocus={(e) => {
        focused.current = true;
        setDraft(value === null ? '' : String(value));
        const el = e.currentTarget;
        // select()는 포커스도 가져가므로, 그 사이 다른 칸으로 옮겼으면 건드리지 않는다
        requestAnimationFrame(() => {
          if (document.activeElement === el) el.select();
        });
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onKeyDown={(e) => {
        if (enterDone(e, p.onEnter)) return;
        if (e.key === 'Escape') {
          setDraft(value === null ? '' : String(value));
          e.currentTarget.blur();
        }
      }}
    />
  );
}

/** 목록 고르기. 목록 밖 값(엑셀에서 가져온 값)은 그대로 보여 준다 */
export function SelectCell({
  value, options, onCommit, placeholder = '선택', titles, ...p
}: Base & { value: string; options: readonly string[]; onCommit: (v: string) => void; placeholder?: string; titles?: Record<string, string> }) {
  const outside = value !== '' && !options.includes(value);
  return (
    <select
      aria-label={p.label}
      data-col={p.dataCol}
      className={`${p.className ?? gridField} cursor-pointer pr-6 ${value ? '' : 'text-ink-mute'}`}
      value={value}
      disabled={p.disabled}
      title={titles?.[value]}
      onChange={(e) => onCommit(e.target.value)}
    >
      <option value="">{placeholder}</option>
      {outside && <option value={value}>{value} (목록 밖)</option>}
      {options.map((o) => (
        <option key={o} value={o} title={titles?.[o]}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** 날짜: 달력 입력. 엑셀에서 가져온 날짜가 아닌 글자는 글자 칸으로 */
export function DateCell({ value, onCommit, min, max, ...p }: Base & { value: string; onCommit: (v: string) => void; min?: string; max?: string }) {
  if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return <TextCell {...p} value={value} onCommit={onCommit} placeholder="2027-02-03" />;
  return (
    <input
      type="date"
      aria-label={p.label}
      data-col={p.dataCol}
      className={`${p.className ?? gridField} num ${value ? '' : 'text-ink-mute'}`}
      value={value}
      min={min}
      max={max}
      disabled={p.disabled}
      onChange={(e) => {
        if (e.target.value !== value) onCommit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && p.onEnter) {
          e.preventDefault();
          p.onEnter(e);
        }
      }}
    />
  );
}
