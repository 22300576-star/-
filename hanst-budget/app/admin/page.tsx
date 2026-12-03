import { redirect } from 'next/navigation';

/** 예전 관리자 주소 → 한 페이지로 통합 */
export default function AdminRedirect() {
  redirect('/');
}
