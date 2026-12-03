const nf = new Intl.NumberFormat('ko-KR');

/** 1500000 → "1,500,000" */
export function num(n: number): string {
  return nf.format(Math.round(n));
}

/** 1500000 → "1,500,000원" */
export function won(n: number): string {
  return `${num(n)}원`;
}

/** 차액 부호 포함: +62,000 / −72,000 / 0 */
export function signed(n: number): string {
  if (n > 0) return `+${num(n)}`;
  if (n < 0) return `−${num(Math.abs(n))}`;
  return '0';
}

/** 축 라벨용 만원 축약: 6000000 → "600만" */
export function manwon(n: number): string {
  if (n === 0) return '0';
  const man = n / 10000;
  if (Math.abs(man) >= 1) return `${nf.format(Math.round(man))}만`;
  return num(n);
}

/** 소수 1자리 퍼센트 */
export function pct(ratio: number): string {
  if (!Number.isFinite(ratio)) return '0.0%';
  return `${ratio.toFixed(1)}%`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** ISO → "2027-02-21 14:30" (로컬 시간) */
export function dateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 파일명용 "20270221-1430" */
export function stamp(d = new Date()): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** 입력용: "1,500,000" → 1500000 (숫자 외 제거) */
export function parseAmount(s: string): number {
  const digits = s.replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
