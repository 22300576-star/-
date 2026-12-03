import Link from 'next/link';
import { Eye, LockKeyhole, ArrowRight } from 'lucide-react';
import { DEFAULT_SHARE_ID } from '@/lib/budgetStore';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-12">
      <p className="text-sm font-semibold text-brand">2027 한스트 기획운영팀</p>
      <h1 className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-3xl">2027 한동대학교 한스트(HanST) 예결산안</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-sub sm:text-base">
        6개 팀의 예산 편성과 실제 지출, 영수증 증빙을 한곳에서 관리하고, 교내 감사와 학우 누구나 결산을 확인할 수 있도록 공개합니다.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href={`/s/${DEFAULT_SHARE_ID}`} className="card group flex flex-col gap-3 p-6 transition hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand"><Eye className="h-5 w-5" /></span>
          <span className="text-lg font-bold text-ink">공개 예결산안 보기</span>
          <span className="text-sm text-ink-sub">로그인 없이 누구나 열람할 수 있는 읽기 전용 페이지입니다.</span>
          <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand">열람하기 <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
        </Link>
        <Link href="/admin" className="card group flex flex-col gap-3 p-6 transition hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-ink"><LockKeyhole className="h-5 w-5" /></span>
          <span className="text-lg font-bold text-ink">관리자 진입</span>
          <span className="text-sm text-ink-sub">기획운영팀 전용. 예산 편성·지출 입력·영수증 검토와 공유 링크 발급을 합니다.</span>
          <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand">PIN 입력 <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
        </Link>
      </div>
    </main>
  );
}
