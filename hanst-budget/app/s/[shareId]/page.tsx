import type { Metadata } from 'next';
import { PublicView } from '@/components/PublicView';

export const metadata: Metadata = {
  title: '2027 한동대학교 한스트(HanST) 예결산안 · 공개',
  robots: { index: false },
};

export default function SharePage({ params }: { params: { shareId: string } }) {
  return <PublicView shareId={decodeURIComponent(params.shareId)} />;
}
