import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { AdminLogin } from '@/components/request/AdminLogin';
import { IntegrationPage } from '@/components/request/IntegrationPage';
import { ADMIN_COOKIE, adminPassword, verifyToken } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '부팀장 관리자 · 2027 HanST 예산요청서', robots: { index: false } };

/** 부팀장 관리자: 비밀번호로 들어가 세부팀 요청서를 통합한다 */
export default function AdminPage() {
  const ok = verifyToken(cookies().get(ADMIN_COOKIE)?.value);
  return ok ? <IntegrationPage /> : <AdminLogin configured={!!adminPassword()} />;
}
