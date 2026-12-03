/**
 * 산출근거 문자열에서 합계를 계산한다.
 *  - '+' 로 나눈 각 덩어리에서 금액 = 마지막 숫자 (예: "빽다방 5천원 상품권 25,000" → 25,000)
 *  - 곱하기(×, *, 숫자 사이 x)가 있으면 앞 덩어리의 마지막 숫자 × 뒤 덩어리의 첫 숫자
 *  - '=' 가 있으면 마지막 '=' 뒤 숫자를 합계로 본다
 *  - "5천", "3만" 같은 한글 단위 지원
 */
const NUM = /(\d[\d,]*(?:\.\d+)?)\s*(만|천)?/g;

function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const m of Array.from(text.matchAll(NUM))) {
    let v = parseFloat(m[1].replace(/,/g, ''));
    if (Number.isNaN(v)) continue;
    if (m[2] === '만') v *= 10000;
    if (m[2] === '천') v *= 1000;
    out.push(v);
  }
  return out;
}

const TIMES = /\s*[×*]\s*|(?<=\d)\s*[xX]\s*(?=\d)|\s[xX]\s/;

function termValue(term: string): number {
  const parts = term.split(TIMES);
  if (parts.length === 1) {
    const ns = numbersIn(term);
    return ns.length ? ns[ns.length - 1] : 0;
  }
  const first = numbersIn(parts[0]);
  let v = first.length ? first[first.length - 1] : 0;
  for (const p of parts.slice(1)) {
    const ns = numbersIn(p);
    v *= ns.length ? ns[0] : 1;
  }
  return v;
}

export function basisTotal(text: string | undefined | null): number {
  const s = (text ?? '').trim();
  if (!s) return 0;
  const eq = s.lastIndexOf('=');
  if (eq >= 0) {
    const ns = numbersIn(s.slice(eq + 1));
    if (ns.length) return Math.round(ns[0]);
  }
  return Math.round(s.split('+').reduce((sum, t) => sum + termValue(t), 0));
}
