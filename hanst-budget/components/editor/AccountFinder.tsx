'use client';

import { Search } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { accountKey, EXPENSE_ACCOUNTS, EXPENSE_CATALOG, INCOME_CATALOG, type AccountHang } from '@/lib/accounts';

/** 자주 쓰는 말 → 항 */
const KEYWORDS: Record<string, string> = {
  버스: '대여비', 차량: '대여비', 렌트: '대여비', 대관: '대여비', 장비: '대여비', 음향: '대여비', 무전기: '대여비', 사다리차: '대여비',
  택시: '여비교통비', 교통: '여비교통비', 기차: '여비교통비', ktx: '여비교통비', 주유: '여비교통비',
  택배: '운영비', 퀵: '운영비', 배송: '운영비', 용달: '운영비',
  수수료: '수수료비용', 송금: '수수료비용',
  현수막: '광고 선전비', 배너: '광고 선전비', 홍보: '광고 선전비', 광고: '광고 선전비',
  포스터: '인쇄비', 리플렛: '인쇄비', 명찰: '인쇄비', 자료집: '인쇄비', 인쇄: '인쇄비', 제본: '인쇄비',
  다과: '복리후생비', 간식: '복리후생비', 커피: '복리후생비', 엠티: '복리후생비',
  도시락: '식비', 식사: '식비', 밥: '식비', 생수: '식비', 음료: '식비', 피자: '식비', 치킨: '식비',
  회의: '회의비',
  상품권: '상품비', 굿즈: '상품비', 기념품: '상품비', 티셔츠: '상품비', 경품: '상품비',
  보험: '보험료',
  강사: '인건비', 사례비: '인건비', 섭외: '인건비', 공연팀: '인건비',
  숙소: '여비교통비', 호텔: '여비교통비', 숙박: '여비교통비',
  회식: '회식비', 뒤풀이: '회식비', 통신: '통신비', 요금: '통신비', 문자: '통신비', 명함: '명함제작비',
  수리: '수선비', 고장: '수선비', 접대: '접대비', 손님: '접대비', 이자: '이자비용', 판공: '판공비', 재해: '재해 손실', 파손: '재해 손실',
  물품: '운영비', 재료: '운영비', 소품: '운영비', 진행: '운영비',
  폰트: '구독비', 음원: '구독비', 구독: '구독비', 라이선스: '구독비', 소프트웨어: '구독비',
  펜: '사무용품비', 종이: '사무용품비', 파일: '사무용품비', 볼펜: '사무용품비', 복사지: '사무용품비',
  테이프: '소모품비', 건전지: '소모품비', 배터리: '소모품비', 케이블: '소모품비', 장갑: '소모품비', 청소: '소모품비',
  의자: '비품비', 책상: '비품비', 프린터: '비품비',
  교육: '교육 훈련비', 워크숍: '교육 훈련비',
  예비: '예비비',
};

function search(q: string): AccountHang[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const hits = new Map<string, AccountHang>();
  for (const [k, hang] of Object.entries(KEYWORDS)) {
    if (s.includes(k) || k.includes(s)) {
      const a = EXPENSE_ACCOUNTS.find((x) => x.hang === hang);
      if (a) hits.set(accountKey(a), a);
    }
  }
  for (const a of EXPENSE_ACCOUNTS) {
    if (a.hang.includes(s) || a.description.includes(s)) hits.set(accountKey(a), a);
  }
  return Array.from(hits.values()).slice(0, 4);
}

export function AccountFinder() {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const results = useMemo(() => search(q), [q]);
  return (
    <section className="card p-4" aria-labelledby="finder-title">
      <h2 id="finder-title" className="text-base font-bold text-ink">계정과목 찾기</h2>
      <p className="mt-1 text-sm text-ink-sub">쓴 돈을 적어 보세요. 버스, 현수막, 다과처럼.</p>
      <label className="relative mt-3 block">
        <span className="sr-only">무엇을 샀나요</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" aria-hidden />
        <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 현수막" />
      </label>
      {q.trim() && (
        <ul className="mt-3 flex flex-col gap-2" aria-live="polite">
          {results.length === 0 && <li className="text-sm text-ink-sub">맞는 항을 찾지 못했습니다. 다른 말로 적어 보세요.</li>}
          {results.map((a) => (
            <li key={accountKey(a)} className="rounded-lg bg-brand-50 p-3">
              <p className="text-xs text-ink-sub">{a.gwan === a.jang ? `${a.jang} › (사업명)` : `${a.jang} › ${a.gwan}`}</p>
              <p className="font-bold text-brand">{a.hang}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-sub">{a.description}</p>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="mt-3 text-sm font-semibold text-brand hover:underline" onClick={() => setAll(true)}>
        장·관 전부 보기
      </button>
      <Modal open={all} onClose={() => setAll(false)} size="lg" title="장·관·항 전부 보기" subtitle="정기·비정기 사업비의 관은 사업명을 직접 적습니다.">
        <div className="flex flex-col gap-5">
          {([
            ['지출', EXPENSE_CATALOG],
            ['수입', INCOME_CATALOG],
          ] as const).map(([title, cat]) => (
            <section key={title}>
              <h3 className="mb-2 text-sm font-bold text-ink">{title}</h3>
              <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-50 text-left text-xs text-ink-sub">
                  <tr>
                    <th className="w-28 px-2 py-1.5">장</th>
                    <th className="w-28 px-2 py-1.5">관</th>
                    <th className="w-28 px-2 py-1.5">항</th>
                    <th className="px-2 py-1.5">정의</th>
                  </tr>
                </thead>
                <tbody>
                  {cat.map((j) =>
                    j.gwans.map((g, gi) => (
                      <Fragment key={`${j.jang}-${g.gwan ?? 'free'}`}>
                        {g.hangs.map(([hang, desc], hi) => (
                          <tr key={hang} className="border-t border-line align-top">
                            {gi === 0 && hi === 0 && (
                              <td rowSpan={j.gwans.reduce((n, x) => n + x.hangs.length, 0)} className="border-r border-line px-2 py-1.5 font-semibold">{j.jang}</td>
                            )}
                            {hi === 0 && (
                              <td rowSpan={g.hangs.length} className="border-r border-line px-2 py-1.5">{g.gwan ?? <span className="text-ink-mute">사업명</span>}</td>
                            )}
                            <td className="px-2 py-1.5 font-medium">{hang}</td>
                            <td className="px-2 py-1.5 text-xs leading-relaxed text-ink-sub">{desc}</td>
                          </tr>
                        ))}
                      </Fragment>
                    )),
                  )}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      </Modal>
    </section>
  );
}
