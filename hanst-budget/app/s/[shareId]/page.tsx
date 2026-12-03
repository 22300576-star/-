'use client';

import { useEffect } from 'react';

/** 예전 공유 주소(/s/{id}#d=…) → /?s={id}&mode=view#d=… (해시는 서버로 오지 않아 브라우저에서 옮긴다) */
export default function LegacyShareRedirect({ params }: { params: { shareId: string } }) {
  useEffect(() => {
    window.location.replace(`/?s=${encodeURIComponent(decodeURIComponent(params.shareId))}&mode=view${window.location.hash}`);
  }, [params.shareId]);
  return null;
}
