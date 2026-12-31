import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, ADMIN_MAX_AGE, adminPassword, checkPassword, issueToken } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!adminPassword()) {
    return NextResponse.json({ error: '관리자 비밀번호가 아직 설정되지 않았습니다. (환경 변수 HANST_ADMIN_PASSWORD)' }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (!checkPassword(body?.password)) {
    // 마구 넣어 보는 것을 늦춘다
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json({ error: '비밀번호가 맞지 않습니다.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, issueToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ADMIN_MAX_AGE,
  });
  return res;
}
