import { notFound } from 'next/navigation';
import { TeamPage } from '@/components/request/TeamPage';
import { SUBTEAMS, subteamById } from '@/lib/request/constants';

export const dynamicParams = false;

export function generateStaticParams() {
  return SUBTEAMS.map((s) => ({ team: s.id }));
}

export function generateMetadata({ params }: { params: { team: string } }) {
  const t = subteamById(params.team);
  return { title: t ? `${t.name} 예산요청서 · 2027 HanST 기획운영팀` : '예산요청서' };
}

export default function TeamRoute({ params }: { params: { team: string } }) {
  const t = subteamById(params.team);
  if (!t) notFound();
  return <TeamPage teamId={t.id} />;
}
