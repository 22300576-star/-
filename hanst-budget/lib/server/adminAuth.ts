import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Op } from '@/lib/request/types';

/** 부팀장(관리자) 로그인 쿠키 */
export const ADMIN_COOKIE = 'hanst_admin';
export const ADMIN_MAX_AGE = 60 * 60 * 12; // 12시간

/** 비밀번호는 Netlify 환경 변수 HANST_ADMIN_PASSWORD 에 둔다 (코드에 적지 않는다) */
export function adminPassword(): string | null {
  const p = process.env.HANST_ADMIN_PASSWORD?.trim();
  return p ? p : null;
}

function sign(exp: number, pw: string) {
  return createHmac('sha256', pw).update(`hanst-admin:${exp}`).digest('base64url');
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(input: unknown): boolean {
  const pw = adminPassword();
  return !!pw && typeof input === 'string' && same(input, pw);
}

/** 만료 시각 + 서명. 비밀번호를 바꾸면 이전 쿠키는 모두 풀린다 */
export function issueToken(now = Date.now()): string {
  const pw = adminPassword();
  if (!pw) throw new Error('관리자 비밀번호가 설정되지 않았습니다.');
  const exp = Math.floor(now / 1000) + ADMIN_MAX_AGE;
  return `${exp}.${sign(exp, pw)}`;
}

export function verifyToken(token: string | undefined | null, now = Date.now()): boolean {
  const pw = adminPassword();
  if (!pw || !token) return false;
  const [expRaw, sig] = token.split('.');
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || !sig || exp * 1000 < now) return false;
  return same(sig, sign(exp, pw));
}

export function tokenFromCookieHeader(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === ADMIN_COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

const ACCOUNTING = ['approved', 'fund', 'adjustReason'] as const;

/** 부팀장만 할 수 있는 작업: 작성자 정보, 세부팀 메모, 본부 회계 칸 */
export function needsAdmin(ops: unknown): boolean {
  if (!Array.isArray(ops)) return false;
  return ops.some((raw) => {
    const op = raw as Partial<Op> & { patch?: Record<string, unknown> };
    if (op?.t === 'meta') return true;
    if (op?.t === 'team') return !!op.patch && 'memo' in op.patch;
    if (op?.t === 'patch') return !!op.patch && ACCOUNTING.some((k) => k in op.patch!);
    return false;
  });
}
