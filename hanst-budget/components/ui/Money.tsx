import { num, signed } from '@/lib/format';

/** 표 셀용 금액. 0/null은 회색 em dash */
export function Money({ value, unit = false, className = '' }: { value: number | null; unit?: boolean; className?: string }) {
  if (value === null || value === 0) return <span className={`num text-ink-mute ${className}`}>—</span>;
  return (
    <span className={`num ${className}`}>
      {num(value)}
      {unit && '원'}
    </span>
  );
}

/** 차액: 양수 파랑(+), 음수 빨강(−), 0 회색 */
export function Diff({ value, muted = false, unit = false }: { value: number; muted?: boolean; unit?: boolean }) {
  const cls = muted || value === 0 ? 'text-ink-mute' : value > 0 ? 'text-save' : 'text-over';
  return (
    <span className={`num font-semibold ${cls}`}>
      {signed(value)}
      {unit && '원'}
    </span>
  );
}
