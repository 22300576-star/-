import { ChevronRight, LockKeyhole, PencilLine } from 'lucide-react';
import Link from 'next/link';
import { NightCard, SiteBar } from '@/components/brand/Brand';
import { SUBTEAMS, TEAM } from '@/lib/request/constants';

/** 첫 화면: 세부팀 고르기 + 부팀장 관리자 입구 */
export function HomePage() {
  return (
    <>
      <SiteBar
        right={
          <Link href="/admin" className="btn-on-night min-h-[36px] px-3">
            <LockKeyhole className="h-4 w-4" /> 관리자
          </Link>
        }
      />
      <main className="mx-auto flex max-w-[960px] flex-col gap-6 px-4 py-8 sm:px-6">
        <NightCard className="px-6 py-7 sm:px-8">
          <div className="relative flex flex-col gap-2">
            <p className="text-sm font-semibold text-petal-300">2027 HanST · {TEAM.name}</p>
            <h1 className="font-display text-2xl text-brand-100 sm:text-3xl">예산요청서 작성</h1>
            <p className="text-sm text-brand-100/75">우리 세부팀을 골라 예산요청 항목을 적고, 다 쓰면 부팀장에게 제출합니다.</p>
          </div>
        </NightCard>

        <section aria-labelledby="teams-title" className="flex flex-col gap-3">
          <h2 id="teams-title" className="section-title flex items-center gap-2">
            <PencilLine className="h-5 w-5" aria-hidden /> 세부팀 고르기
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SUBTEAMS.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/t/${s.id}`}
                  className="card flex items-center justify-between px-5 py-4 transition hover:border-petal-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="text-base font-bold text-ink">{s.name}</span>
                  <ChevronRight className="h-5 w-5 text-ink-mute" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Link
          href="/admin"
          className="card flex items-center justify-between gap-3 px-5 py-4 transition hover:border-petal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <span className="flex items-center gap-3">
            <LockKeyhole className="h-5 w-5 text-brand" aria-hidden />
            <span>
              <span className="block text-base font-bold text-ink">부팀장 관리자</span>
              <span className="block text-sm text-ink-sub">통합 현황 · 승인액 입력 · 통합 엑셀 내려받기 (비밀번호 필요)</span>
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-ink-mute" aria-hidden />
        </Link>
      </main>
    </>
  );
}
