'use client';

import { ClipboardList, ClipboardPaste, FileDown, FileUp, Home, LockKeyhole, MessageSquareText, PencilLine, Plus, Send, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { nanoid } from 'nanoid';
import { useCallback, useEffect, useState } from 'react';
import { NightCard, SiteBar } from '@/components/brand/Brand';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { SUBTEAMS, TEAM, subteamById, type SubteamId } from '@/lib/request/constants';
import { teamIssues, totalsOf } from '@/lib/request/calc';
import { useBudget } from '@/lib/request/useBudget';
import { downloadRequestXlsx } from '@/lib/request/xlsx';
import { stamp } from '@/lib/format';
import type { Op } from '@/lib/request/types';
import { ImportDialog } from './ImportDialog';
import { PageTabs } from './PageTabs';
import { CategoryGuide, IssueList, issueCounts, NightInput, shortTime, StatTiles, StatusChip, SyncBadge } from './parts';
import { buildRows, RequestTable } from './RequestTable';
import { useEditor } from './useEditor';

export function SubteamNav({ current }: { current: SubteamId | 'all' }) {
  return (
    <nav aria-label="세부팀" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      <Link
        href="/admin"
        aria-current={current === 'all' ? 'page' : undefined}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
          current === 'all' ? 'border-night bg-night text-brand-100 shadow-card' : 'border-line bg-white text-ink-sub hover:border-petal-300 hover:text-ink'
        }`}
      >
        <LockKeyhole className="h-4 w-4" aria-hidden /> 통합 현황 (관리자)
      </Link>
      {SUBTEAMS.map((s) => (
        <Link
          key={s.id}
          href={`/t/${s.id}`}
          aria-current={current === s.id ? 'page' : undefined}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
            current === s.id ? 'border-night bg-night text-brand-100 shadow-card' : 'border-line bg-white text-ink-sub hover:border-petal-300 hover:text-ink'
          }`}
        >
          {s.name}
        </Link>
      ))}
    </nav>
  );
}

/** 세부팀 작성 화면: 세부팀이 자기 줄을 적고 부팀장에게 제출한다 */
export function TeamPage({ teamId }: { teamId: SubteamId }) {
  const toast = useToast();
  const { doc, status, error, pendingCount, dispatch } = useBudget();
  const team = subteamById(teamId) ?? SUBTEAMS[0];
  const [importKind, setImportKind] = useState<'file' | 'paste' | null>(null);
  const [askSubmit, setAskSubmit] = useState(false);

  const items = doc ? doc.items.filter((i) => i.subteam === teamId) : [];
  const info = doc?.teams[teamId];
  const pages = info?.pages ?? [];
  // 지금 보고 있는 페이지 (브라우저에 기억, 지워진 페이지면 첫 페이지)
  const [pageId, setPageId] = useState('');
  const pageKey = `hanst-page-${teamId}`;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(pageKey);
      if (saved) setPageId(saved);
    } catch {}
  }, [pageKey]);
  const page = pages.find((p) => p.id === pageId) ?? pages[0];
  const choosePage = useCallback(
    (id: string) => {
      setPageId(id);
      try {
        localStorage.setItem(pageKey, id);
      } catch {}
    },
    [pageKey],
  );
  const pageItems = page ? items.filter((i) => i.page === page.id) : [];
  const rows = buildRows(pageItems, 'local');
  const submitted = info?.status === 'submitted';
  const editor = useEditor(doc, dispatch, { showSubteam: false, showAccounting: false, readOnly: submitted, rows });
  const setTeam = useCallback(
    (patch: Extract<Op, { t: 'team' }>['patch']) => dispatch({ t: 'team', team: teamId, patch }),
    [dispatch, teamId],
  );

  if (!doc || !info || !page)
    return (
      <>
        <SiteBar />
        <main className="mx-auto max-w-[1400px] px-4 py-10 text-sm text-ink-sub sm:px-6" aria-busy="true">
          불러오는 중…
        </main>
      </>
    );

  const totals = totalsOf(items);
  const issues = teamIssues(doc, teamId);
  const counts = issueCounts(issues);

  const pageOp = (action: 'add' | 'rename' | 'del', id: string, name?: string) =>
    dispatch({ t: 'page', team: teamId, action, id, ...(name ? { name } : {}) });
  const addPage = (name: string) => {
    const id = nanoid(10);
    pageOp('add', id, name);
    choosePage(id);
    toast(`‘${name}’ 페이지를 만들었습니다`);
  };
  const deletePage = (id: string) => {
    const gone = pages.find((p) => p.id === id);
    pageOp('del', id);
    if (id === page.id) choosePage(pages.find((p) => p.id !== id)?.id ?? '');
    toast(`‘${gone?.name ?? ''}’ 페이지를 지웠습니다`);
  };
  /** 확인 목록에서 누른 줄이 다른 페이지에 있으면 그 페이지로 옮겨 간다 */
  const jump = (itemId: string) => {
    const it = items.find((i) => i.id === itemId);
    if (it && it.page !== page.id) choosePage(it.page);
    editor.jump(itemId);
  };

  const submit = () => {
    setTeam({ status: 'submitted' });
    setAskSubmit(false);
    toast(`${team.name} 예산요청서를 제출했습니다`);
  };
  const exportXlsx = async (onlyPage = false) => {
    try {
      const safe = page.name.replace(/[\\/:*?"<>|\s]+/g, '_');
      await downloadRequestXlsx(
        { writer: info.writer, contact: info.contact, items: onlyPage ? pageItems : items },
        `2027_HanST_예산요청서_${TEAM.name}_${team.name}${onlyPage ? `_${safe}` : ''}_${stamp().slice(0, 8)}.xlsx`,
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : '내려받지 못했습니다', 'error');
    }
  };

  return (
    <>
      <SiteBar
        right={
          <Link href="/" className="btn-on-night min-h-[36px] px-3">
            <Home className="h-4 w-4" /> 처음으로
          </Link>
        }
      />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-6">
        <SubteamNav current={teamId} />

        <NightCard className="px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-petal-300">2027 HanST {TEAM.name} · 세부팀 예산요청서</p>
                <h1 className="mt-1 text-[1.9rem] leading-tight text-[#F9D7E7] sm:text-[2.3rem]">{team.name} 예산요청서</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusChip info={info} count={totals.count} onNight />
                  <SyncBadge status={status} error={error} pending={pendingCount} />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <NightInput label="작성자" star value={info.writer} placeholder="이름" onCommit={(v) => setTeam({ writer: v })} />
                <NightInput label="연락처" value={info.contact} placeholder="010-0000-0000" inputMode="tel" onCommit={(v) => setTeam({ contact: v })} />
              </div>
            </div>
            <StatTiles totals={totals} totalLabel="요청액" />
            <div className="flex flex-wrap items-center gap-2">
              {submitted ? (
                <button type="button" className="btn-on-night" onClick={() => setTeam({ status: 'draft' })}>
                  <PencilLine className="h-4 w-4" /> 다시 수정하기
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-petal"
                  disabled={!totals.count}
                  onClick={() => (counts.warn ? setAskSubmit(true) : submit())}
                >
                  <Send className="h-4 w-4" /> 부팀장에게 제출하기
                </button>
              )}
              <button type="button" className="btn-on-night" onClick={() => void exportXlsx()} disabled={!totals.count}>
                <FileDown className="h-4 w-4" /> {pages.length > 1 ? '모든 페이지 엑셀로 받기' : '이 세부팀만 엑셀로 받기'}
              </button>
              {!totals.count && <span className="text-sm text-brand-100/60">항목을 하나 이상 적으면 제출할 수 있습니다.</span>}
            </div>
          </div>
        </NightCard>

        {info.memo.trim() && (
          <aside className="flex items-start gap-3 rounded-xl border border-petal-200 bg-petal-50 px-4 py-3 text-sm text-ink">
            <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-petal-600" aria-hidden />
            <p>
              <b className="mr-1.5">부팀장 메모</b>
              <span className="whitespace-pre-line">{info.memo}</span>
            </p>
          </aside>
        )}
        {submitted && (
          <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-100">
            {shortTime(info.submittedAt)}에 제출했습니다. 고칠 내용이 있으면 <b>다시 수정하기</b>를 누르세요. 부팀장 화면에는 다시 ‘작성 중’으로 보입니다.
          </p>
        )}

        <PageTabs
          pages={pages}
          items={items}
          active={page.id}
          readOnly={submitted}
          onSelect={choosePage}
          onAdd={addPage}
          onRename={(id, name) => pageOp('rename', id, name)}
          onDelete={deletePage}
        />

        <section aria-labelledby="list-title" className="-mt-2 flex flex-col gap-3 rounded-xl border border-line bg-white/60 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="list-title" className="section-title flex min-w-0 items-center gap-2">
              <ClipboardList className="h-5 w-5 shrink-0" aria-hidden /> 요청 항목
              <span className="truncate text-base font-semibold text-ink-sub">· {page.name}</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" onClick={() => editor.add(teamId, page.id)} disabled={submitted}>
                <Plus className="h-4 w-4" /> 항목 추가
              </button>
              <button
                type="button"
                className="btn-secondary enabled:hover:border-red-200 enabled:hover:bg-red-50 enabled:hover:text-over"
                onClick={editor.deleteSelected}
                disabled={submitted || !editor.selectedCount}
                title={editor.selectedCount ? undefined : '표 왼쪽 네모로 지울 줄을 고르세요'}
              >
                <Trash2 className="h-4 w-4" /> 선택 항목 삭제{editor.selectedCount ? ` (${editor.selectedCount})` : ''}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setImportKind('paste')} disabled={submitted}>
                <ClipboardPaste className="h-4 w-4" /> 엑셀에서 붙여넣기
              </button>
              <button type="button" className="btn-secondary" onClick={() => setImportKind('file')} disabled={submitted}>
                <FileUp className="h-4 w-4" /> 양식 파일 가져오기
              </button>
              {pages.length > 1 && (
                <button type="button" className="btn-secondary" onClick={() => void exportXlsx(true)} disabled={!rows.some((r) => r.no)}>
                  <FileDown className="h-4 w-4" /> 이 페이지만 엑셀로
                </button>
              )}
            </div>
          </div>
          <p className="text-xs text-ink-sub">
            <span className="text-petal-600">★</span> 필수 · <span className="rounded bg-amber-50 px-1 ring-1 ring-inset ring-amber-200">노란 칸</span> 아직 비었거나 목록 밖 값 ·{' '}
            <span className="rounded bg-slate-100 px-1">회색 칸</span> 자동 계산 · 고치면 바로 공용 목록에 저장되고, Enter는 아래 줄로 갑니다. 지울 줄은 왼쪽 네모로 고른 뒤 <b className="font-semibold text-ink">선택 항목 삭제</b>를 누릅니다.
          </p>
          <RequestTable
            caption={`${team.name} ${page.name} 예산요청 항목`}
            groups={[{ team: teamId, rows }]}
            showSubteam={false}
            showAccounting={false}
            readOnly={submitted}
            highlightId={editor.highlightId}
            onPatch={editor.onPatch}
            onDelete={editor.onDelete}
            onDuplicate={editor.onDuplicate}
            onOpen={editor.onOpen}
            selected={editor.selected}
            onToggle={editor.onToggle}
            onToggleAll={editor.onToggleAll}
            empty={
              <span className="flex flex-col items-center gap-3">
                ‘{page.name}’ 페이지에 아직 적은 항목이 없습니다.
                {!submitted && (
                  <button type="button" className="btn-primary" onClick={() => editor.add(teamId, page.id)}>
                    <Plus className="h-4 w-4" /> 첫 항목 추가
                  </button>
                )}
              </span>
            }
          />
        </section>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
          <section className="card p-4" aria-labelledby="check-title">
            <h2 id="check-title" className="text-base font-bold text-ink">제출 전 확인</h2>
            <p className="mb-2 mt-0.5 text-xs text-ink-sub">줄을 누르면 표의 그 칸으로 갑니다.</p>
            <IssueList issues={issues} onJump={jump} limit={8} />
          </section>
          <section className="card p-4 text-sm" aria-labelledby="howto-title">
            <h2 id="howto-title" className="text-base font-bold text-ink">작성 순서</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink-sub">
              <li>위에 <b className="text-ink">작성자</b>를 적습니다.</li>
              <li>필요하면 <b className="text-ink">새 페이지</b>로 ‘1차 예산요청서’, ‘2차 예산요청서’처럼 페이지를 나눕니다. 줄은 지금 고른 페이지에 적힙니다.</li>
              <li><b className="text-ink">항목 추가</b>로 줄을 만들고 ★ 칸을 채웁니다. 요청금액은 단위 × 단가 + 배송비로 자동 계산됩니다.</li>
              <li>이미 엑셀로 적어 둔 게 있으면 <b className="text-ink">붙여넣기</b>나 <b className="text-ink">양식 파일 가져오기</b>로 옮깁니다.</li>
              <li>다 적었으면 <b className="text-ink">부팀장에게 제출하기</b>를 누릅니다. 부팀장이 세부팀 것을 모아 본부 회계에 냅니다.</li>
            </ol>
          </section>
          <CategoryGuide />
        </div>
      </main>

      {editor.dialogs}
      <ImportDialog
        open={importKind !== null}
        kind={importKind ?? 'file'}
        target={teamId}
        page={{ id: page.id, name: page.name }}
        existing={rows.filter((r) => r.no).length}
        writerEmpty={!info.writer.trim()}
        onClose={() => setImportKind(null)}
        onApply={(ops, n) => {
          dispatch(ops);
          setImportKind(null);
          toast(`${n}줄을 가져왔습니다`);
        }}
      />
      <ConfirmModal
        open={askSubmit}
        title="빈 칸이 있는데 제출할까요?"
        message={`확인이 필요한 곳이 ${counts.warn}개 있습니다 (아래 '제출 전 확인'). 부팀장이 볼 수 있도록 그래도 제출할 수 있고, 나중에 다시 수정할 수도 있습니다.`}
        confirmLabel="그래도 제출"
        onCancel={() => setAskSubmit(false)}
        onConfirm={submit}
      />
    </>
  );
}
