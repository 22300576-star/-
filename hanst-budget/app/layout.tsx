import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: '2027 한동대학교 한스트(HanST) 예결산안',
  description: '2027 한스트 6개 팀의 예산 편성, 지출 집행, 영수증 증빙, 결산 공개',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1B2144' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-canvas antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
