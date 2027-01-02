'use client';

import { ClipboardPaste, FileSpreadsheet } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { SUBTEAMS, subteamById, type SubteamId } from '@/lib/request/constants';
import { amountOf } from '@/lib/request/calc';
import { blankItem } from '@/lib/request/model';
import { guessStartColumn, parseTsv, PASTE_COLUMNS, rowsFromPaste } from '@/lib/request/paste';
import { parseRequestXlsx, type ImportedRow } from '@/lib/request/xlsx';
import { num } from '@/lib/format';
import type { Op } from '@/lib/request/types';

interface Props {
  open: boolean;
  /** 세부팀 화면이면 그 세부팀, 통합 화면이면 auto (B열 세부팀대로 나눔) */
  target: SubteamId | 'auto';
  /** 세부팀 화면에서 가져올 페이지 (id·이름) */
  page?: { id: string; name: string };
  kind: 'file' | 'paste';
  /** 그 세부팀에 이미 있는 줄 수 (바꾸기 안내용) */
  existing: number;
  /** 세부팀 작성자가 비어 있으면 파일의 작성자를 넣는다 */
  writerEmpty: boolean;
  onApply: (ops: Op[], count: number) => void;
  onClose: () => void;
}

export function ImportDialog({ open, target, page, kind, existing, writerEmpty, onApply, onClose }: Props) {
  const [rows, setRows] = useState<ImportedRow[] | null>(null);
  const [fileInfo, setFileInfo] = useState<{ name: string; writer: string; contact: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [start, setStart] = useState('C');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [takeOthers, setTakeOthers] = useState(false);
  const [fallback, setFallback] = useState<SubteamId | ''>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const pasted = useMemo(() => (kind === 'paste' && text.trim() ? parseTsv(text) : []), [kind, text]);
  const list = kind === 'paste' ? (pasted.length ? rowsFromPaste(pasted, start) : []) : rows ?? [];

  /** 어느 세부팀에 들어갈지 정한 줄 */
  const placed = list
    .map((r) => {
      if (target !== 'auto') {
        const other = r.subteam !== null && r.subteam !== target;
        return { r, team: other && !takeOthers ? null : target };
      }
      return { r, team: r.subteam ?? (fallback || null) };
    })
    .filter((x): x is { r: ImportedRow; team: SubteamId } => x.team !== null);
  const others = target !== 'auto' ? list.filter((r) => r.subteam !== null && r.subteam !== target).length : 0;
  const unknown = target === 'auto' ? list.filter((r) => r.subteam === null).length : 0;
  const sum = placed.reduce((a, x) => a + (amountOf({ qty: x.r.patch.qty ?? null, unitPrice: x.r.patch.unitPrice ?? null, shipping: x.r.patch.shipping ?? null }) ?? 0), 0);

  const reset = () => {
    setRows(null);
    setFileInfo(null);
    setError(null);
    setText('');
    setMode('append');
    setTakeOthers(false);
    setFallback('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    try {
      const parsed = await parseRequestXlsx(await f.arrayBuffer());
      setRows(parsed.rows);
      setFileInfo({ name: f.name, writer: parsed.writer, contact: parsed.contact });
      if (!parsed.rows.length) setError('10행부터 적힌 항목을 찾지 못했습니다. 예산요청서 양식 파일인지 확인해 주세요.');
    } catch (e) {
      setRows(null);
      setError(e instanceof Error ? e.message : '파일을 읽지 못했습니다');
    }
  };

  const apply = () => {
    const now = new Date().toISOString();
    const byTeam = new Map<SubteamId, Op & { t: 'import' }>();
    for (const { r, team } of placed) {
      let op = byTeam.get(team);
      if (!op) {
        op = { t: 'import', team, items: [], mode: target === 'auto' ? 'append' : mode, ...(target !== 'auto' && page ? { page: page.id } : {}) };
        byTeam.set(team, op);
      }
      op.items.push(blankItem(team, nanoid(12), now, r.patch));
    }
    const ops: Op[] = Array.from(byTeam.values());
    if (target !== 'auto' && writerEmpty && fileInfo?.writer)
      ops.push({ t: 'team', team: target, patch: { writer: fileInfo.writer, ...(fileInfo.contact ? { contact: fileInfo.contact } : {}) } });
    onApply(ops, placed.length);
    reset();
  };

  const targetName = target === 'auto' ? '' : subteamById(target)?.name ?? '';
  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title={kind === 'file' ? '예산요청서 엑셀 가져오기' : '엑셀에서 복사해 붙여넣기'}
      subtitle={
        target === 'auto'
          ? 'B열(세부팀)을 보고 세부팀별로 나눠 넣습니다.'
          : `가져온 줄은 모두 ${targetName}${page ? `의 ‘${page.name}’ 페이지` : ''}에 들어갑니다.`
      }
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={close}>
            취소
          </button>
          <button type="button" className="btn-primary" disabled={!placed.length} onClick={apply}>
            {placed.length ? `${placed.length}줄 ${mode === 'replace' && target !== 'auto' ? '바꿔 넣기' : '추가'}` : '가져올 줄 없음'}
          </button>
        </>
      }
    >
      {kind === 'file' ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-sub">본부가 나눠 준 <b className="text-ink">2027 HanST 예산요청서</b> 양식에 적은 파일(.xlsx)을 고르세요. 10행부터 B~S열을 읽습니다.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} data-autofocus>
              <FileSpreadsheet className="h-4 w-4" /> 파일 고르기
            </button>
            {fileInfo && <span className="text-sm text-ink-sub">{fileInfo.name}</span>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            aria-label="예산요청서 엑셀 파일"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="paste-box">
            엑셀·구글 시트에서 줄을 복사해 아래에 붙여넣으세요 (Ctrl+V)
          </label>
          <textarea
            id="paste-box"
            data-autofocus
            className="input min-h-[120px] font-mono text-xs"
            value={text}
            placeholder={'Day2\t축제\t운영비\t생수 500ml\t120\t병\t500\t…'}
            onChange={(e) => {
              setText(e.target.value);
              const t = parseTsv(e.target.value);
              if (t.length) setStart(guessStartColumn(t));
            }}
            onPaste={(e) => {
              const t = e.clipboardData.getData('text');
              if (t) setStart(guessStartColumn(parseTsv(t)));
            }}
          />
          <label className="flex flex-wrap items-center gap-2 text-sm text-ink-sub">
            붙여넣은 첫 칸은 양식의
            <select className="input w-auto py-1.5" value={start} onChange={(e) => setStart(e.target.value)} aria-label="첫 칸의 열">
              {PASTE_COLUMNS.slice(0, 5).map((c) => (
                <option key={c} value={c}>
                  {c}열 {({ A: '항목번호', B: '세부팀', C: '활용 프로그램', D: '분류', E: '품목' } as Record<string, string>)[c]}
                </option>
              ))}
            </select>
            입니다.
          </label>
        </div>
      )}

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-over">{error}</p>}

      {list.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="num text-sm text-ink">
            읽은 줄 <b>{list.length}</b> · 가져올 줄 <b>{placed.length}</b> · 요청금액 합계 <b>{num(sum)}원</b>
          </p>
          {others > 0 && (
            <label className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-ink">
              <input type="checkbox" className="mt-0.5" checked={takeOthers} onChange={(e) => setTakeOthers(e.target.checked)} />
              <span>
                B열이 다른 세부팀인 줄이 {others}개 있습니다. 보통은 빼고 가져옵니다. 이것도 모두 {targetName}로 가져오려면 체크하세요.
              </span>
            </label>
          )}
          {unknown > 0 && (
            <label className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-ink">
              B열 세부팀을 알 수 없는 줄 {unknown}개:
              <select className="input w-auto py-1.5" value={fallback} onChange={(e) => setFallback(e.target.value as SubteamId | '')} aria-label="세부팀을 모르는 줄">
                <option value="">가져오지 않기</option>
                {SUBTEAMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}에 넣기
                  </option>
                ))}
              </select>
            </label>
          )}
          {target !== 'auto' && existing > 0 && (
            <fieldset className="flex flex-wrap gap-4 text-sm">
              <legend className="sr-only">넣는 방법</legend>
              <label className="flex items-center gap-1.5">
                <input type="radio" name="import-mode" checked={mode === 'append'} onChange={() => setMode('append')} /> 지금 {existing}줄 뒤에 추가
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span className={mode === 'replace' ? 'font-semibold text-over' : ''}>지금 {existing}줄을 지우고 바꾸기</span>
              </label>
            </fieldset>
          )}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[620px] border-collapse text-xs">
              <thead>
                <tr>
                  {['세부팀', '분류', '품목(내역)', '단위', '단가', '배송비', '요청금액', '지출 필요일'].map((h) => (
                    <th key={h} className="th py-1.5 text-xs">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="num">
                {list.slice(0, 8).map((r, i) => {
                  const a = amountOf({ qty: r.patch.qty ?? null, unitPrice: r.patch.unitPrice ?? null, shipping: r.patch.shipping ?? null });
                  return (
                    <tr key={i}>
                      <td className="td py-1.5 text-xs">{r.subteamText || <span className="text-ink-mute">—</span>}</td>
                      <td className="td py-1.5 text-xs">{r.patch.category}</td>
                      <td className="td py-1.5 text-xs">{r.patch.item}</td>
                      <td className="td py-1.5 text-right text-xs">{r.patch.qty ?? ''}{r.patch.unit}</td>
                      <td className="td py-1.5 text-right text-xs">{r.patch.unitPrice !== null && r.patch.unitPrice !== undefined ? num(r.patch.unitPrice) : ''}</td>
                      <td className="td py-1.5 text-right text-xs">{r.patch.shipping ? num(r.patch.shipping) : ''}</td>
                      <td className="td py-1.5 text-right text-xs font-semibold">{a === null ? '—' : num(a)}</td>
                      <td className="td py-1.5 text-xs">{r.patch.needDate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.length > 8 && <p className="text-xs text-ink-mute">앞 8줄만 미리 보여 줍니다.</p>}
        </div>
      )}
      {kind === 'paste' && !list.length && text.trim() && <p className="mt-3 text-sm text-ink-sub">읽을 수 있는 줄이 없습니다. 첫 칸의 열을 확인해 주세요.</p>}
      {kind === 'paste' && !text.trim() && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-mute">
          <ClipboardPaste className="h-3.5 w-3.5" /> 양식의 열 순서(B 세부팀 · C 활용 프로그램 · D 분류 · E 품목 · F 단위 · G 단위명 · H 단가 · I 배송비 · J 요청금액 · K 산출근거 · L 중요도 · M 지출 방법 · N 지출 필요일 · O 거래 업체 · P 링크·비고) 그대로 복사하면 됩니다.
        </p>
      )}
    </Modal>
  );
}
