'use client';

import { LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';

export const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || '2027';

export function PinModal({ onSuccess }: { onSuccess: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (value: string) => {
    if (value === ADMIN_PIN) {
      onSuccess();
      return;
    }
    setError(true);
    setShakeKey((k) => k + 1);
    setPin('');
    inputRef.current?.focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <form
        key={shakeKey}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-title"
        onSubmit={(e) => {
          e.preventDefault();
          submit(pin);
        }}
        className={`w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl ${error ? 'animate-shake' : ''}`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand"><LockKeyhole className="h-6 w-6" /></span>
        <h1 id="pin-title" className="mt-4 text-lg font-bold">관리자 PIN 입력</h1>
        <p className="mt-1 text-sm text-ink-sub">기획운영팀 예결산 관리 페이지입니다.</p>
        <label htmlFor="pin" className="sr-only">PIN 4자리</label>
        <input
          id="pin"
          ref={inputRef}
          autoFocus
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 4);
            setPin(v);
            setError(false);
            if (v.length === 4) submit(v);
          }}
          className="input mt-4 text-center text-2xl tracking-[0.6em]"
          aria-invalid={error}
          aria-describedby="pin-help"
        />
        <p id="pin-help" className={`mt-2 min-h-[20px] text-sm ${error ? 'font-semibold text-over' : 'text-ink-sub'}`} role={error ? 'alert' : undefined}>
          {error ? 'PIN이 올바르지 않습니다' : '숫자 4자리를 입력하세요'}
        </p>
        <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-ink-sub">간이 보호이며 보안 인증이 아닙니다. 실제 운영 시 Supabase Auth로 교체하세요.</p>
        <div className="mt-4 flex gap-2">
          <Link href="/" className="btn-secondary flex-1">돌아가기</Link>
          <button type="submit" className="btn-primary flex-1" disabled={pin.length !== 4}>확인</button>
        </div>
      </form>
    </div>
  );
}
