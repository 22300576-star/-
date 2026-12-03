'use client';

import { useEffect, useState } from 'react';
import type { StepProps } from './types';

const FLOW = [
  ['수입', '지원금·참가비·이월금 등 쓸 수 있는 돈을 먼저 적습니다.'],
  ['팀 배정', '수입 총계 안에서 6개 팀에 예산을 나눕니다. 편성 후에 맞춰도 됩니다.'],
  ['예산 편성', '팀별로 무엇을 얼마에 살지 표에 바로 적습니다. 엑셀에서 붙여넣을 수도 있습니다.'],
  ['집행·정산', '실제로 쓴 금액, 날짜, 결제수단, 영수증을 채웁니다.'],
  ['검토·공개', '검사 결과를 확인하고 읽기 전용 공유 링크를 발급합니다.'],
];

export function InfoStep({ doc, act, goto }: StepProps) {
  const [title, setTitle] = useState(doc.meta.title);
  const [org, setOrg] = useState(doc.meta.orgName);
  const [year, setYear] = useState(String(doc.meta.fiscalYear));
  useEffect(() => {
    setTitle(doc.meta.title);
    setOrg(doc.meta.orgName);
    setYear(String(doc.meta.fiscalYear));
  }, [doc.meta.title, doc.meta.orgName, doc.meta.fiscalYear]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="card p-5">
        <h2 className="section-title">문서 기본 정보</h2>
        <p className="mt-1 text-sm text-ink-sub">공개 페이지와 인쇄물 맨 위에 찍히는 정보입니다. 입력칸을 벗어나면 자동 저장됩니다.</p>
        <div className="mt-4 flex flex-col gap-3">
          <div>
            <label htmlFor="m-title" className="label">문서 제목</label>
            <input id="m-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== doc.meta.title && act.updateMeta({ title: title.trim() })} />
          </div>
          <div>
            <label htmlFor="m-org" className="label">서류에 찍히는 기구 이름</label>
            <input id="m-org" className="input" value={org} onChange={(e) => setOrg(e.target.value)} onBlur={() => org.trim() && org !== doc.meta.orgName && act.updateMeta({ orgName: org.trim() })} />
          </div>
          <div>
            <label htmlFor="m-year" className="label">회계연도</label>
            <input
              id="m-year"
              inputMode="numeric"
              className="input num w-32"
              value={year}
              onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onBlur={() => {
                const y = parseInt(year, 10);
                if (y >= 2000 && y !== doc.meta.fiscalYear) void act.updateMeta({ fiscalYear: y });
              }}
            />
          </div>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="section-title">작성 순서</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {FLOW.map(([name, desc], i) => (
            <li key={name} className="flex gap-3">
              <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand">{i + 2}</span>
              <div>
                <p className="font-semibold text-ink">{name}</p>
                <p className="text-sm text-ink-sub">{desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-primary mt-5 w-full sm:w-auto" onClick={() => goto('income')}>수입 입력 시작하기</button>
      </section>
    </div>
  );
}
