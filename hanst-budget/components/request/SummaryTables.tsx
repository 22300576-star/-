import { FUNDS, PRIORITIES } from '@/lib/request/constants';
import type { ApprovedRow, MatrixRow, Summary } from '@/lib/request/calc';
import { num } from '@/lib/format';

const cell = (v: number) => (v ? num(v) : <span className="text-ink-mute">0</span>);

function Matrix({ title, first, rows, total, check, checkLabel }: { title: string; first: string; rows: MatrixRow[]; total: MatrixRow; check: number; checkLabel: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="th">{first}</th>
              {PRIORITIES.map((p) => (
                <th key={p} className="th text-right">{p}</th>
              ))}
              <th className="th text-right">미지정</th>
              <th className="th text-right">총계</th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="td font-semibold">{r.label}</td>
                {r.cells.map((v, i) => (
                  <td key={i} className="td text-right">{cell(v)}</td>
                ))}
                <td className="td text-right">{cell(r.unassigned)}</td>
                <td className="td bg-slate-50 text-right font-bold">{cell(r.total)}</td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-bold">
              <td className="td">총계</td>
              {total.cells.map((v, i) => (
                <td key={i} className="td text-right">{num(v)}</td>
              ))}
              <td className="td text-right">{num(total.unassigned)}</td>
              <td className="td text-right">{num(total.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className={`num text-sm ${check ? 'font-bold text-over' : 'text-ink-sub'}`}>
        {checkLabel}: {num(check)}
        {check ? ' — 0이 아니면 빠진 줄이 있습니다' : ' (정상)'}
      </p>
    </section>
  );
}

function Approved({ rows, total, missing }: { rows: ApprovedRow[]; total: ApprovedRow; missing: number }) {
  const line = (r: ApprovedRow, strong = false) => (
    <tr key={r.label} className={strong ? 'bg-slate-50 font-bold' : ''}>
      <td className={`td ${strong ? '' : 'font-semibold'}`}>{r.label}</td>
      {r.funds.map((v, i) => (
        <td key={i} className="td text-right">{strong ? num(v) : cell(v)}</td>
      ))}
      <td className="td text-right">{strong ? num(r.unassigned) : cell(r.unassigned)}</td>
      <td className="td bg-[#EEF4FC] text-right font-bold">{num(r.approved)}</td>
      <td className="td text-right">{num(r.requested)}</td>
      <td className={`td text-right ${r.diff < 0 ? 'text-over' : ''}`}>{num(r.diff)}</td>
    </tr>
  );
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-base font-bold text-ink">3. 승인액: 분류별 × 재원 <span className="text-sm font-semibold text-ink-sub">(담당선생님 결정 후 회계 작성)</span></h3>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="th">분류</th>
              {FUNDS.map((f) => (
                <th key={f} className="th text-right">{f}</th>
              ))}
              <th className="th text-right">미지정</th>
              <th className="th bg-[#DCE8F7] text-right text-[#2B4C7E]">승인 총계</th>
              <th className="th text-right">요청 총계</th>
              <th className="th text-right">차액(승인-요청)</th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => line(r))}
            {line(total, true)}
          </tbody>
        </table>
      </div>
      <p className="num text-sm text-ink-sub">승인액을 아직 안 쓴 줄: {missing}</p>
    </section>
  );
}

/** 양식 요약 시트와 같은 표 세 개 */
export function SummaryTables({ s }: { s: Summary }) {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ['선결제 필수', s.prepay],
          ['후결제 가능', s.postpay],
          ['학교 증빙 대상 (승인)', s.schoolEvidence],
        ].map(([label, v]) => (
          <div key={label as string} className="card px-4 py-3">
            <dt className="text-xs font-semibold text-ink-sub">{label}</dt>
            <dd className="num mt-1 font-display text-2xl text-ink">{num(v as number)}<span className="ml-0.5 text-sm text-ink-sub">원</span></dd>
          </div>
        ))}
      </dl>
      <p className="num -mt-3 text-sm text-ink-sub">
        지출 방법 확인 중·미입력 금액: <b className="text-ink">{num(s.pending)}원</b> · 학교 증빙 대상은 재원이 교비비·국고인 승인액입니다.
      </p>
      <Matrix title="1. 요청액: 분류별 × 중요도" first="분류" rows={s.byCategory} total={s.byCategoryTotal} check={s.categoryCheck} checkLabel="검산 (요청 총액 − 분류별 총계)" />
      <Matrix title="2. 요청액: 세부팀별 × 중요도" first="세부팀" rows={s.bySubteam} total={s.bySubteamTotal} check={s.subteamCheck} checkLabel="검산 (요청 총액 − 세부팀별 총계)" />
      <Approved rows={s.approved} total={s.approvedTotal} missing={s.approvalMissing} />
    </div>
  );
}
