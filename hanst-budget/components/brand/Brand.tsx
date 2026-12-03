/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from 'react';

/** 표지의 별 점: 연분홍 점 + 남보라 테두리. 장식이라 스크린리더에서 숨김 */
const DOTS: [number, number, number][] = [
  [6, 70, 7], [14, 28, 6], [23, 82, 5], [31, 18, 7], [44, 40, 6], [52, 12, 8],
  [63, 30, 6], [71, 74, 5], [79, 20, 7], [88, 58, 6], [95, 26, 5],
];

export function Stars({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {DOTS.map(([x, y, s], i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#F9D7E7] ring-2 ring-iris"
          style={{ left: `${x}%`, top: `${y}%`, width: s, height: s }}
        />
      ))}
    </div>
  );
}

/** 2027 HanST 로고 (표지에서 잘라낸 이미지) */
export function Logo({ size = 'sm', className = '' }: { size?: 'sm' | 'lg'; className?: string }) {
  return size === 'lg' ? (
    <img src="/brand/hanst-logo.png" alt="2027 HanST" width={640} height={384} className={`h-auto ${className}`} />
  ) : (
    <img src="/brand/hanst-logo-sm.png" alt="2027 HanST" width={160} height={96} className={`h-auto ${className}`} />
  );
}

/** 모든 화면 맨 위 남색 띠: 로고 + 서비스 이름 + (작성/보기 전환) */
export function SiteBar({ right }: { right?: ReactNode }) {
  return (
    <div className="no-print relative overflow-hidden bg-night">
      <Stars className="left-[30%] opacity-70" />
      <div className="relative mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <a href="/" className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-petal">
          <Logo className="w-[72px] sm:w-[84px]" />
          <span className="font-display text-lg leading-none text-brand-100 sm:text-xl">
            예·결산
            <span className="ml-2 hidden text-sm text-petal-300 sm:inline">한스트 기획운영팀</span>
          </span>
        </a>
        {right}
      </div>
    </div>
  );
}

/** 남색 머리 카드 (제목 영역) */
export function NightCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`night-print relative overflow-hidden rounded-2xl bg-night text-brand-100 ${className}`}>
      <Stars className="no-print left-[45%] opacity-60" />
      <div
        aria-hidden
        className="no-print pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-petal opacity-25 blur-2xl"
      />
      <div className="relative">{children}</div>
    </div>
  );
}
