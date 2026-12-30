import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: '2027 HanST 기획운영팀 예산요청서',
  description: '기획운영팀 세부팀(Day1&5·Day2·Day3·Day4·채플팀·기운 팀장진)이 예산요청서를 작성하고, 회계 담당이 모아 본부 양식 엑셀로 제출합니다.',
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
