'use client';

import { KeyRound, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { NightCard, SiteBar } from '@/components/brand/Brand';

/** 부팀장 관리자 화면에 들어가기 전 비밀번호 */
export function AdminLogin({ configured }: { configured: boolean }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `로그인하지 못했습니다 (${res.status})`);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인하지 못했습니다');
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <>
      <SiteBar />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-12">
        <NightCard className="px-6 py-7">
          <form onSubmit={submit} className="relative flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                <LockKeyhole className="h-5 w-5 text-petal-300" aria-hidden />
              </span>
              <div>
                <h1 className="font-display text-xl text-brand-100">부팀장 관리자</h1>
                <p className="text-sm text-brand-100/70">통합 현황은 부팀장만 볼 수 있습니다</p>
              </div>
            </div>
            {configured ? (
              <>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-brand-100">
                  비밀번호
                  <input
                    type="password"
                    autoFocus
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="min-h-[44px] rounded-lg border border-white/15 bg-[#262B4D] px-3 text-base text-brand-100 outline-none placeholder:text-brand-100/40 focus:border-petal-300"
                    aria-invalid={!!error}
                    aria-describedby={error ? 'login-error' : undefined}
                  />
                </label>
                {error && (
                  <p id="login-error" role="alert" className="text-sm font-semibold text-petal-300">
                    {error}
                  </p>
                )}
                <button type="submit" className="btn bg-petal text-night hover:bg-petal-300" disabled={!password || busy}>
                  <KeyRound className="h-4 w-4" /> {busy ? '확인 중…' : '들어가기'}
                </button>
              </>
            ) : (
              <p role="alert" className="rounded-lg bg-white/10 px-3 py-2.5 text-sm text-brand-100">
                관리자 비밀번호가 아직 설정되지 않았습니다. Netlify 환경 변수 <b>HANST_ADMIN_PASSWORD</b>를 정하면 들어갈 수 있습니다.
              </p>
            )}
          </form>
        </NightCard>
        <p className="text-center text-sm text-ink-sub">
          세부팀이라면 <Link href="/" className="font-semibold text-brand underline underline-offset-2">처음 화면</Link>에서 우리 팀을 고르세요.
        </p>
      </main>
    </>
  );
}
