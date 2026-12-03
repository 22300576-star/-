'use client';

import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TeamSummary } from '@/lib/calc';
import { manwon, num, pct } from '@/lib/format';
import { withAlpha } from '@/lib/teams';

interface Datum { name: string; color: string; 배정: number; 결산: number; rate: number }

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Datum }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-bold" style={{ color: d.color }}>{d.name}</p>
      <p className="num">배정 예산 {num(d.배정)}원</p>
      <p className="num">결산액 {num(d.결산)}원</p>
      <p className="num font-semibold">집행률 {pct(d.rate)}</p>
    </div>
  );
}

export function TeamBarChart({ teams, showActual }: { teams: TeamSummary[]; showActual: boolean }) {
  const data: Datum[] = teams.map((t) => ({ name: t.name, color: t.color, 배정: t.allocation, 결산: t.actual, rate: t.rate }));
  return (
    <div className="h-[320px] w-full" role="img" aria-label="6개 팀 예산액 대비 결산액 막대 차트">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#E2E8F0' }} tick={{ fontSize: 12, fill: '#475569' }} interval={0} />
          <YAxis tickFormatter={manwon} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748B' }} width={52} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
          <Legend
            iconType="square"
            wrapperStyle={{ fontSize: 12 }}
            payload={[
              { value: '배정 예산 (연한 색)', type: 'square', color: '#94A3B8' },
              ...(showActual ? [{ value: '결산액 (진한 색)', type: 'square' as const, color: '#334155' }] : []),
            ]}
          />
          <Bar dataKey="배정" radius={[4, 4, 0, 0]} maxBarSize={36}>
            {data.map((d) => <Cell key={d.name} fill={withAlpha(d.color, 0.35)} />)}
          </Bar>
          {showActual && (
            <Bar dataKey="결산" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Bar>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
