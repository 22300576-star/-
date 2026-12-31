'use client';

import { Check, Copy, Database, Download, ExternalLink, FileSpreadsheet, FileUp, LogOut, Plus, Trash2, Upload } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { NightCard, SiteBar } from '@/components/brand/Brand';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { MAX_ROWS, SUBTEAMS, TEAM, type SubteamId } from '@/lib/request/constants';
import { docIssues, exportRows, isBlank, summarize, totalsOf } from '@/lib/request/calc';
import { useBudget } from '@/lib/request/useBudget';
import { downloadRequestXlsx } from '@/lib/request/xlsx';
import { num, stamp } from '@/lib/format';
import type { BudgetDoc } from '@/lib/request/types';
import { ImportDialog } from './ImportDialog';
import { CategoryGuide, IssueList, issueCounts, NightInput, StatTiles, StatusChip, SyncBadge } from './parts';
import { buildRows, RequestTable, type TableGroup } from './RequestTable';
import { SubteamNav } from './TeamPage';
import { SummaryTables } from './SummaryTables';
import { useEditor } from './useEditor';

type Tab = 'list' | 'summary' | 'check';

/** 회계 메모: 세부팀 화면 위에 보인다 */
function MemoBox({ value, onCommit, team }: { value: string; onCommit: (v: string) => void; team: string }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  return (
    <textarea
      aria-label={`${team}에게 남길 메모`}
      className="input min-h-[60px] resize-y text-sm"
      placeholder="세부팀에게 남길 메모 (세부팀 화면 위에 보입니다)"
      value={draft}
      maxLength={1000}
      onFocus={() => (focused.current = true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        focused.current = false;
        if (draft.trim() !== value) onCommit(draft.trim());
      }}
    />
  );
}

function CopyLink({ path, label }: { path: string; label: string }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost min-h-[36px] px-2.5"
      aria-label={`${label} 작성 화면 링크 복사`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
          toast(`${label} 작성 화면 링크를 복사했습니다`);
        } catch {
          toast('복사하지 못했습니다. 작성 화면을 열어 주소를 복사하세요.', 'error');
        }
      }}
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} 링크 복사
    </button>
  );
}

/** 부팀장 통합 화면: 세부팀 제출 현황 · 통합 목록 · 요약 · 검사 · 통합 엑셀 */
export function IntegrationPage() {
  const toast = useToast();
  const { doc, status, error, pendingCount, dispatch, restore } = useBudget({
    onDenied: () => {
      toast('관리자 로그인이 풀렸습니다. 다시 로그인해 주세요.', 'error');
      setTimeout(() => window.location.reload(), 1200);
    },
  });
  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => null);
    window.location.href = '/';
  };
  const bar = (
    <SiteBar
      right={
        <button type="button" className="btn-on-night min-h-[36px] px-3" onClick={logout}>
          <LogOut className="h-4 w-4" /> 로그아웃
        </button>
      }
    />
  );
  const [tab, setTab] = useState<Tab>('list');
  const [showAccounting, setShowAccounting] = useState(false);
  const [askExport, setAskExport] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [restoreDoc, setRestoreDoc] = useState<{ raw: unknown; name: string; count: number } | null>(null);
  const backupRef = useRef<HTMLInputElement>(null);

  const rows = doc ? buildRows(doc.items, 'integrated') : [];
  const editor = useEditor(doc, dispatch, { showSubteam: true, showAccounting, readOnly: false, rows });

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'summary' || t === 'check' || t === 'list') setTab(t);
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.delete('stage');
    p.delete('team');
    if (tab === 'list') p.delete('tab');
    else p.set('tab', tab);
    const qs = p.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [tab]);

  if (!doc)
    return (
      <>
        {bar}
        <main className="mx-auto max-w-[1400px] px-4 py-10 text-sm text-ink-sub sm:px-6" aria-busy="true">
          불러오는 중…
        </main>
      </>
    );

  const totals = totalsOf(doc.items);
  const issues = docIssues(doc);
  const counts = issueCounts(issues);
  const exportCount = exportRows(doc.items).length;
  const submittedTeams = SUBTEAMS.filter((s) => doc.teams[s.id].status === 'submitted').length;
  const notSubmitted = SUBTEAMS.filter((s) => doc.teams[s.id].status !== 'submitted' && doc.items.some((i) => i.subteam === s.id && !isBlank(i))).length;

  const groups: TableGroup[] = SUBTEAMS.map((s) => {
    const g = rows.filter((r) => r.item.subteam === s.id);
    const t = totalsOf(g.map((r) => r.item));
    return {
      team: s.id,
      rows: g,
      header: (
        <>
          <span className="font-display text-base text-ink">{s.name}</span>
          <StatusChip info={doc.teams[s.id]} count={t.count} />
          <span className="num whitespace-nowrap text-sm text-ink-sub">
            {t.count}건 · {num(t.total)}원
          </span>
          <button type="button" className="btn-ghost min-h-[30px] px-2 text-xs" onClick={() => editor.add(s.id)}>
            <Plus className="h-3.5 w-3.5" /> 줄 추가
          </button>
          <Link href={`/t/${s.id}`} className="btn-ghost min-h-[30px] px-2 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> 작성 화면
          </Link>
        </>
      ),
    };
  });

  const doExport = async () => {
    setAskExport(false);
    try {
      await downloadRequestXlsx(
        { writer: doc.writer, contact: doc.contact, items: doc.items },
        `2027_HanST_예산요청서_${TEAM.name}_${stamp().slice(0, 8)}.xlsx`,
      );
      toast('통합 예산요청서를 내려받았습니다');
    } catch (e) {
      toast(e instanceof Error ? e.message : '내려받지 못했습니다', 'error');
    }
  };
  const tryExport = () => {
    if (counts.error) {
      toast(`양식은 ${MAX_ROWS}줄까지입니다. 줄 수를 줄여 주세요.`, 'error');
      setTab('check');
      return;
    }
    if (!exportCount) {
      toast('아직 내보낼 항목이 없습니다', 'error');
      return;
    }
    if (counts.warn || notSubmitted) setAskExport(true);
    else void doExport();
  };

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `2027_HanST_예산요청서_백업_${stamp()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const pickBackup = async (f: File | undefined) => {
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text()) as Partial<BudgetDoc>;
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || !raw.teams) throw new Error();
      setRestoreDoc({ raw, name: f.name, count: raw.items.length });
    } catch {
      toast('이 사이트에서 내려받은 백업(.json) 파일이 아닙니다', 'error');
    }
  };

  const TABS: [Tab, string, string?][] = [
    ['list', '통합 목록', `${exportCount}건`],
    ['summary', '요약'],
    ['check', '제출 전 검사', counts.warn + counts.error ? `${counts.warn + counts.error}` : undefined],
  ];

  return (
    <>
      {bar}
      <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-6">
        <SubteamNav current="all" />

        <NightCard className="px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-petal-300">부팀장 · 세부팀 요청서를 모아 본부 회계에 제출합니다</p>
                <h1 className="mt-1 text-[1.75rem] leading-tight text-[#F9D7E7] sm:text-[2.2rem]">2027 HanST {TEAM.name} 통합 예산요청서</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="num rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-brand-100">
                    제출 완료 {submittedTeams}/{SUBTEAMS.length}
                  </span>
                  <SyncBadge status={status} error={error} pending={pendingCount} />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1 text-xs font-semibold text-brand-100/70">
                  <span>
                    팀명<span className="ml-0.5 text-petal-300">★</span>
                  </span>
                  <span className="rounded-lg border border-white/10 bg-[#252A4C] px-3 py-2 text-sm font-semibold text-brand-100">{TEAM.name}</span>
                </div>
                <NightInput label="작성자" star value={doc.writer} placeholder="부팀장 이름" onCommit={(v) => dispatch({ t: 'meta', patch: { writer: v } })} />
                <NightInput label="연락처" value={doc.contact} placeholder="010-0000-0000" inputMode="tel" onCommit={(v) => dispatch({ t: 'meta', patch: { contact: v } })} />
              </div>
            </div>
            <StatTiles totals={totals} />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-petal" onClick={tryExport}>
                <FileSpreadsheet className="h-4 w-4" /> 통합 예산요청서 엑셀 내려받기
              </button>
              <span className="text-sm text-brand-100/60">본부 양식 그대로 · 세부팀 순서로 기운-001부터 번호가 붙습니다</span>
            </div>
          </div>
        </NightCard>

        <section aria-labelledby="teams-title" className="flex flex-col gap-3">
          <h2 id="teams-title" className="section-title">세부팀 현황</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {SUBTEAMS.map((s) => {
              const info = doc.teams[s.id];
              const list = doc.items.filter((i) => i.subteam === s.id);
              const t = totalsOf(list);
              const warn = issues.filter((x) => x.team === s.id && x.level === 'warn' && x.itemId).length;
              return (
                <article key={s.id} className="card flex flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl text-ink">{s.name}</h3>
                    <StatusChip info={info} count={t.count} />
                  </div>
                  <p className="num text-sm text-ink">
                    <b className="font-display text-lg">{num(t.total)}원</b>
                    <span className="ml-2 text-ink-sub">{t.count}건</span>
                    {warn > 0 && <span className="ml-2 font-semibold text-amber-600">확인 필요 {warn}줄</span>}
                  </p>
                  <p className="text-xs text-ink-sub">
                    {info.writer ? `작성자 ${info.writer}${info.contact ? ` · ${info.contact}` : ''}` : '작성자 미입력'}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Link href={`/t/${s.id}`} className="btn-secondary min-h-[36px] px-3">
                      작성 화면
                    </Link>
                    <CopyLink path={`/t/${s.id}`} label={s.name} />
                    {info.status === 'submitted' && (
                      <button type="button" className="btn-ghost min-h-[36px] px-2.5" onClick={() => dispatch({ t: 'team', team: s.id, patch: { status: 'draft' } })}>
                        수정 요청
                      </button>
                    )}
                  </div>
                  <MemoBox team={s.name} value={info.memo} onCommit={(v) => dispatch({ t: 'team', team: s.id as SubteamId, patch: { memo: v } })} />
                </article>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="통합 보기">
          {TABS.map(([id, label, badge]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                tab === id ? 'border-night bg-night text-brand-100 shadow-card' : 'border-line bg-white text-ink-sub hover:border-petal-300 hover:text-ink'
              }`}
            >
              {label}
              {badge && <span className={`num text-xs ${tab === id ? 'text-petal-300' : 'text-ink-mute'}`}>{badge}</span>}
            </button>
          ))}
        </div>

        {tab === 'list' && (
          <section className="flex flex-col gap-3" aria-label="통합 목록">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                <input type="checkbox" className="h-4 w-4 accent-[#2D317E]" checked={showAccounting} onChange={(e) => setShowAccounting(e.target.checked)} />
                본부 회계 작성 칸 보기 (승인액·재원·조정 사유)
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-secondary enabled:hover:border-red-200 enabled:hover:bg-red-50 enabled:hover:text-over"
                  onClick={editor.deleteSelected}
                  disabled={!editor.selectedCount}
                  title={editor.selectedCount ? undefined : '표 왼쪽 네모로 지울 줄을 고르세요'}
                >
                  <Trash2 className="h-4 w-4" /> 선택 항목 삭제{editor.selectedCount ? ` (${editor.selectedCount})` : ''}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setImportOpen(true)}>
                  <FileUp className="h-4 w-4" /> 엑셀 가져오기 (세부팀별로 나눠 넣기)
                </button>
              </div>
            </div>
            <p className="text-xs text-ink-sub">
              세부팀이 적은 내용이 바로 보입니다. 여기서 고쳐도 같은 공용 목록이 바뀝니다. 번호는 내려받을 엑셀의 항목번호와 같습니다. 지울 줄은 왼쪽 네모로 고른 뒤 선택 항목 삭제를 누릅니다.
            </p>
            <RequestTable
              caption="기획운영팀 통합 예산요청 항목"
              groups={groups}
              showSubteam
              showAccounting={showAccounting}
              highlightId={editor.highlightId}
              onPatch={editor.onPatch}
              onDelete={editor.onDelete}
              onDuplicate={editor.onDuplicate}
              onOpen={editor.onOpen}
              selected={editor.selected}
              onToggle={editor.onToggle}
              onToggleAll={editor.onToggleAll}
            />
          </section>
        )}

        {tab === 'summary' && <SummaryTables s={summarize(doc.items)} />}

        {tab === 'check' && (
          <section className="card p-5" aria-label="제출 전 검사">
            <p className="mb-3 text-sm text-ink-sub">
              내려받기 전에 확인하세요. 줄을 누르면 통합 목록의 그 줄로 갑니다. 양식은 {MAX_ROWS}줄까지 들어갑니다 (지금 {exportCount}줄).
            </p>
            <IssueList
              issues={issues}
              onJump={(id) => {
                setTab('list');
                editor.jump(id);
              }}
            />
          </section>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
          <section className="card p-4 text-sm" aria-labelledby="flow-title">
            <h2 id="flow-title" className="text-base font-bold text-ink">진행 순서</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink-sub">
              <li>세부팀 카드의 <b className="text-ink">링크 복사</b>로 각 세부팀에 작성 화면 주소를 보냅니다.</li>
              <li>세부팀이 작성하고 <b className="text-ink">제출</b>하면 카드에 ‘제출 완료’가 뜹니다. 고칠 게 있으면 메모를 남기고 <b className="text-ink">수정 요청</b>을 누릅니다.</li>
              <li><b className="text-ink">제출 전 검사</b>와 <b className="text-ink">요약</b>을 확인합니다.</li>
              <li><b className="text-ink">통합 예산요청서 엑셀 내려받기</b>로 본부 양식 파일을 받아 본부 회계에 제출합니다.</li>
            </ol>
          </section>
          <section className="card flex flex-col gap-2 p-4 text-sm" aria-labelledby="backup-title">
            <h2 id="backup-title" className="flex items-center gap-2 text-base font-bold text-ink">
              <Database className="h-4 w-4" /> 백업
            </h2>
            <p className="text-xs text-ink-sub">모든 세부팀 내용은 공용 저장소에 저장됩니다. 제출 전후로 백업 파일을 받아 두면 안전합니다.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={downloadBackup}>
                <Download className="h-4 w-4" /> 백업 받기
              </button>
              <button type="button" className="btn-ghost" onClick={() => backupRef.current?.click()}>
                <Upload className="h-4 w-4" /> 백업으로 되돌리기
              </button>
              <input
                ref={backupRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="백업 파일"
                onChange={(e) => {
                  void pickBackup(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </section>
          <CategoryGuide />
        </div>
      </main>

      {editor.dialogs}
      <ImportDialog
        open={importOpen}
        kind="file"
        target="auto"
        existing={0}
        writerEmpty={false}
        onClose={() => setImportOpen(false)}
        onApply={(ops, n) => {
          dispatch(ops);
          setImportOpen(false);
          toast(`${n}줄을 세부팀별로 나눠 넣었습니다`);
        }}
      />
      <ConfirmModal
        open={askExport}
        title="그래도 내려받을까요?"
        message={[
          notSubmitted ? `아직 제출 전인 세부팀이 ${notSubmitted}개 있습니다.` : '',
          counts.warn ? `확인이 필요한 곳이 ${counts.warn}개 있습니다 ('제출 전 검사').` : '',
          '지금 내용 그대로 본부 양식 엑셀을 만듭니다.',
        ]
          .filter(Boolean)
          .join(' ')}
        confirmLabel="내려받기"
        onCancel={() => setAskExport(false)}
        onConfirm={() => void doExport()}
      />
      <ConfirmModal
        open={!!restoreDoc}
        title="백업으로 되돌릴까요?"
        message={`공용 저장소의 모든 세부팀 내용을 ‘${restoreDoc?.name ?? ''}’(${restoreDoc?.count ?? 0}줄)로 바꿉니다. 지금 내용은 사라지니 먼저 백업을 받아 두세요.`}
        confirmLabel="되돌리기"
        danger
        onCancel={() => setRestoreDoc(null)}
        onConfirm={async () => {
          const r = restoreDoc;
          setRestoreDoc(null);
          if (!r) return;
          try {
            await restore(r.raw);
            toast('백업으로 되돌렸습니다');
          } catch (e) {
            toast(e instanceof Error ? e.message : '되돌리지 못했습니다', 'error');
          }
        }}
      />
    </>
  );
}
