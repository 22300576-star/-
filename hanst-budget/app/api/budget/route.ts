import { NextResponse } from 'next/server';
import { needsAdmin, tokenFromCookieHeader, verifyToken } from '@/lib/server/adminAuth';
import { readDoc, restoreDoc, StoreConflictError, updateDoc } from '@/lib/server/budgetStore';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

function failure(e: unknown) {
  if (e instanceof StoreConflictError) return json({ error: e.message }, 409);
  console.error('[api/budget]', e);
  return json({ error: '공용 저장소에 연결하지 못했습니다.' }, 503);
}

/** 전체 문서. ?rev=N 이 지금 버전과 같으면 본문 없이 unchanged */
export async function GET(req: Request) {
  try {
    const doc = await readDoc();
    const rev = new URL(req.url).searchParams.get('rev');
    if (rev !== null && Number(rev) === doc.rev) return json({ unchanged: true, rev: doc.rev });
    return json({ doc });
  } catch (e) {
    return failure(e);
  }
}

/** { ops: Op[] } 작업 묶음 적용, 또는 { restore: BudgetDoc } 백업 되돌리기 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { ops?: unknown; restore?: unknown } | null;
  if (!body || (body.ops === undefined && body.restore === undefined)) return json({ error: '잘못된 요청입니다.' }, 400);
  // 백업 되돌리기·작성자·메모·회계 칸은 부팀장(관리자 로그인)만
  if ((body.restore !== undefined || needsAdmin(body.ops)) && !verifyToken(tokenFromCookieHeader(req.headers.get('cookie')))) {
    return json({ error: '부팀장 관리자 로그인이 필요합니다. 다시 로그인해 주세요.', code: 'admin_required' }, 403);
  }
  try {
    const doc = body.restore !== undefined ? await restoreDoc(body.restore) : await updateDoc(body.ops);
    return json({ doc });
  } catch (e) {
    return failure(e);
  }
}
