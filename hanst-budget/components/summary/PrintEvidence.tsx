import { getAccount } from '@/lib/accounts';
import { num } from '@/lib/format';
import { TEAMS } from '@/lib/teams';
import type { BudgetItem } from '@/lib/types';

/** 인쇄용 "증빙 첨부" — 이미지 영수증이 있는 항목을 팀별로 한 페이지에 2장씩 */
export function PrintEvidence({ items }: { items: BudgetItem[] }) {
  const withImage = items.filter((i) => i.receipt?.kind === 'image' && i.receipt.dataUrl);
  const urlOnly = items.filter((i) => i.receipt?.kind === 'url');
  if (withImage.length === 0 && urlOnly.length === 0) return null;
  return (
    <section className="print-only print-break">
      <h2 className="section-title">증빙 첨부</h2>
      <p className="mb-3 text-xs text-ink-sub">이미지 영수증 {withImage.length}건 · URL 영수증 {urlOnly.length}건(목록만 표기)</p>
      {TEAMS.map((t) => {
        const list = withImage.filter((i) => i.teamId === t.id);
        if (!list.length) return null;
        const pages: BudgetItem[][] = [];
        for (let i = 0; i < list.length; i += 2) pages.push(list.slice(i, i + 2));
        return pages.map((page, pi) => (
          <div key={`${t.id}-${pi}`} className="avoid-break mb-4 break-inside-avoid">
            <h3 className="mb-2 text-sm font-bold" style={{ color: t.color }}>{t.name} {pages.length > 1 ? `(${pi + 1}/${pages.length})` : ''}</h3>
            <div className="grid grid-cols-2 gap-4">
              {page.map((it) => (
                <figure key={it.id} className="rounded border border-line p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.receipt?.dataUrl} alt={`${it.name} 영수증`} className="mx-auto max-h-[110mm] w-auto object-contain" />
                  <figcaption className="mt-2 text-xs">
                    <b>{it.name}</b> · {getAccount(it.hang).hang} · <span className="num">{num(it.actualAmount ?? 0)}원</span> · {it.executedAt ?? '—'}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        ));
      })}
      {urlOnly.length > 0 && (
        <div className="avoid-break mt-4">
          <h3 className="mb-1 text-sm font-bold">URL로 등록된 영수증</h3>
          <ul className="list-disc pl-5 text-xs">
            {urlOnly.map((it) => (
              <li key={it.id} className="break-all">
                {it.name} ({num(it.actualAmount ?? 0)}원) — {it.receipt?.url}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
