import { redirect } from 'next/navigation';

/** 예전 공유 주소 → 통합 화면 */
export default function LegacyShareRedirect() {
  redirect('/');
}
