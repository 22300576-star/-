'use client';

import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { accountKey, getAccount, groupedAccounts } from '@/lib/accounts';
import { newId } from '@/lib/budgetStore';
import { suggestStatus } from '@/lib/calc';
import { num, parseAmount } from '@/lib/format';
import { isHttpUrl, isImageUrl, resizeReceiptImage } from '@/lib/image';
import { TEAMS } from '@/lib/teams';
import {
  FUNDS,
  PAYMENT_METHODS,
  STORED_STATUSES,
  type BudgetItem,
  type Fund,
  type PaymentMethod,
  type Receipt,
  type StoredStatus,
  type TeamId,
} from '@/lib/types';
import { ConfirmModal, Modal } from '../ui/Modal';

interface Props {
  open: boolean;
  item: BudgetItem | null;
  defaultTeam: TeamId | 'all';
  onSave: (item: BudgetItem) => Promise<boolean>;
  onClose: () => void;
}

interface FormState {
  teamId: TeamId | '';
  hang: string;
  name: string;
  vendor: string;
  fund: Fund;
  unitPrice: string;
  quantity: string;
  unitLabel: string;
  revised: string;
  note: string;
  actual: string;
  executedAt: string;
  paymentMethod: PaymentMethod | '';
  reason: string;
  receipt: Receipt | null;
  status: StoredStatus;
}

function toForm(item: BudgetItem | null, defaultTeam: TeamId | 'all'): FormState {
  if (!item)
    return {
      teamId: defaultTeam === 'all' ? '' : defaultTeam,
      hang: '',
      name: '',
      vendor: '',
      fund: '비학생회비',
      unitPrice: '',
      quantity: '1',
      unitLabel: '개',
      revised: '',
      note: '',
      actual: '',
      executedAt: '',
      paymentMethod: '',
      reason: '',
      receipt: null,
      status: '예산편성',
    };
  return {
    teamId: item.teamId,
    hang: item.hang,
    name: item.name,
    vendor: item.vendor,
    fund: item.fund,
    unitPrice: num(item.unitPrice),
    quantity: String(item.quantity),
    unitLabel: item.unitLabel,
    revised: item.revisedAmount === null ? '' : num(item.revisedAmount),
    note: item.note,
    actual: item.actualAmount === null ? '' : num(item.actualAmount),
    executedAt: item.executedAt ?? '',
    paymentMethod: item.paymentMethod ?? '',
    reason: item.reason,
    receipt: item.receipt,
    status: item.status,
  };
}

type Errors = Partial<Record<'teamId' | 'hang' | 'name' | 'unitPrice' | 'quantity' | 'receiptUrl', string>>;

function AmountInput({ id, value, onChange, placeholder, invalid }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean }) {
  return (
    <div className="relative">
      <input
        id={id}
        inputMode="numeric"
        className="input num pr-8 text-right"
        value={value}
        placeholder={placeholder}
        aria-invalid={invalid}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d]/g, '');
          onChange(raw ? num(parseInt(raw, 10)) : '');
        }}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-mute">원</span>
    </div>
  );
}

export function ItemFormDialog({ open, item, defaultTeam, onSave, onClose }: Props) {
  const initial = useMemo(() => toForm(item, defaultTeam), [item, defaultTeam]);
  const [f, setF] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [receiptTab, setReceiptTab] = useState<'image' | 'url'>(item?.receipt?.kind ?? 'image');
  const [urlDraft, setUrlDraft] = useState(item?.receipt?.kind === 'url' ? item.receipt.url ?? '' : '');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [confirm, setConfirm] = useState<null | 'close' | 'noReceipt'>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const prevAuto = useRef<{ actual: number | null; hasReceipt: boolean }>({
    actual: initial.actual ? parseAmount(initial.actual) : null,
    hasReceipt: !!initial.receipt,
  });

  useEffect(() => {
    if (!open) return;
    setF(initial);
    setErrors({});
    setReceiptTab(item?.receipt?.kind ?? 'image');
    setUrlDraft(item?.receipt?.kind === 'url' ? item.receipt.url ?? '' : '');
    setUploadError('');
    prevAuto.current = { actual: initial.actual ? parseAmount(initial.actual) : null, hasReceipt: !!initial.receipt };
  }, [open, initial, item]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const unitPrice = parseAmount(f.unitPrice);
  const quantity = parseInt(f.quantity || '0', 10) || 0;
  const budget = unitPrice * quantity;
  const revised = f.revised ? parseAmount(f.revised) : null;
  const confirmed = revised ?? budget;
  const actual = f.actual ? parseAmount(f.actual) : null;
  const over = actual !== null && actual > confirmed ? actual - confirmed : 0;
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  // 결산액·영수증 변화에 따른 상태 자동 제안
  useEffect(() => {
    const hasReceipt = !!f.receipt;
    if (prevAuto.current.actual === actual && prevAuto.current.hasReceipt === hasReceipt) return;
    prevAuto.current = { actual, hasReceipt };
    setF((s) => ({ ...s, status: suggestStatus(s.status, actual, hasReceipt) }));
  }, [actual, f.receipt]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const dataUrl = await resizeReceiptImage(file);
      set('receipt', { kind: 'image', dataUrl, fileName: file.name, uploadedAt: new Date().toISOString() });
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : '이미지를 처리하지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const applyUrl = () => {
    if (!isHttpUrl(urlDraft)) {
      setErrors((e) => ({ ...e, receiptUrl: 'http:// 또는 https:// 로 시작하는 주소를 입력하세요.' }));
      return;
    }
    setErrors((e) => ({ ...e, receiptUrl: undefined }));
    set('receipt', { kind: 'url', url: urlDraft.trim(), uploadedAt: new Date().toISOString() });
  };

  const validate = (): boolean => {
    const e: Errors = {};
    if (!f.teamId) e.teamId = '팀을 선택하세요.';
    if (!f.hang) e.hang = '비목(항)을 선택하세요.';
    if (!f.name.trim()) e.name = '세부 항목명을 입력하세요.';
    else if (f.name.trim().length > 40) e.name = '40자 이내로 입력하세요.';
    if (!f.unitPrice) e.unitPrice = '단가를 입력하세요.';
    if (quantity < 1) e.quantity = '수량은 1 이상이어야 합니다.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const doSave = async () => {
    const now = new Date().toISOString();
    const next: BudgetItem = {
      id: item?.id ?? `it-${newId()}`,
      teamId: f.teamId as TeamId,
      hang: f.hang,
      name: f.name.trim(),
      vendor: f.vendor.trim(),
      fund: f.fund,
      unitPrice,
      quantity,
      unitLabel: f.unitLabel.trim(),
      budgetAmount: budget,
      revisedAmount: revised,
      actualAmount: actual,
      executedAt: f.executedAt || null,
      paymentMethod: f.paymentMethod || null,
      reason: f.reason.trim(),
      receipt: f.receipt,
      status: f.status,
      note: f.note.trim(),
      createdAt: item?.createdAt ?? now,
      updatedAt: now,
    };
    setSaving(true);
    const ok = await onSave(next);
    setSaving(false);
    if (ok) onClose();
  };

  const submit = () => {
    if (!validate()) return;
    if (f.status === '정산완료' && !f.receipt) {
      setConfirm('noReceipt');
      return;
    }
    void doSave();
  };

  const requestClose = () => (dirty ? setConfirm('close') : onClose());
  const account = f.hang ? getAccount(f.hang) : null;

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        size="lg"
        title={item ? '지출 항목 수정' : '지출 항목 추가'}
        subtitle="예산 편성과 집행·영수증 정보를 한 번에 입력합니다."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={requestClose}>취소</button>
            <button type="button" className="btn-primary" onClick={submit} disabled={saving || uploading}>
              {saving ? '저장 중…' : '저장'}
            </button>
          </>
        }
      >
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          {/* 편성 */}
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-bold text-brand">① 예산 편성</legend>
            <div>
              <label htmlFor="f-team" className="label">팀 *</label>
              <select id="f-team" data-autofocus className="input" value={f.teamId} onChange={(e) => set('teamId', e.target.value as TeamId)} aria-invalid={!!errors.teamId}>
                <option value="">팀 선택</option>
                {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {errors.teamId && <p className="mt-1 text-xs text-over">{errors.teamId}</p>}
            </div>
            <div>
              <label htmlFor="f-hang" className="label">비목(항) *</label>
              <select id="f-hang" className="input" value={f.hang} onChange={(e) => set('hang', e.target.value)} aria-invalid={!!errors.hang}>
                <option value="">비목 선택</option>
                {groupedAccounts().map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.options.map((a) => <option key={accountKey(a)} value={accountKey(a)}>{a.hang}</option>)}
                  </optgroup>
                ))}
              </select>
              {errors.hang ? (
                <p className="mt-1 text-xs text-over">{errors.hang}</p>
              ) : (
                account && <p className="mt-1 text-xs text-ink-sub">{account.jang} › {account.gwan} — {account.description}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="f-name" className="label">세부 항목명 * <span className="font-normal text-ink-mute">({f.name.length}/40)</span></label>
              <input id="f-name" className="input" maxLength={40} value={f.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} placeholder="예: 대형 현수막 및 X배너 출력" />
              {errors.name && <p className="mt-1 text-xs text-over">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="f-vendor" className="label">거래처</label>
              <input id="f-vendor" className="input" value={f.vendor} onChange={(e) => set('vendor', e.target.value)} placeholder="예: 애드프린트" />
            </div>
            <div>
              <span className="label">재원</span>
              <div className="flex gap-2" role="radiogroup" aria-label="재원">
                {FUNDS.map((fund) => (
                  <label key={fund} className={`chip flex-1 cursor-pointer justify-center ${f.fund === fund ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub'}`}>
                    <input type="radio" name="fund" className="sr-only" checked={f.fund === fund} onChange={() => set('fund', fund)} />
                    {fund}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="f-unit" className="label">단가 *</label>
              <AmountInput id="f-unit" value={f.unitPrice} onChange={(v) => set('unitPrice', v)} placeholder="0" invalid={!!errors.unitPrice} />
              {errors.unitPrice && <p className="mt-1 text-xs text-over">{errors.unitPrice}</p>}
            </div>
            <div className="grid grid-cols-[1fr_88px] gap-2">
              <div>
                <label htmlFor="f-qty" className="label">수량 *</label>
                <input id="f-qty" inputMode="numeric" className="input num text-right" value={f.quantity} onChange={(e) => set('quantity', e.target.value.replace(/[^\d]/g, ''))} aria-invalid={!!errors.quantity} />
                {errors.quantity && <p className="mt-1 text-xs text-over">{errors.quantity}</p>}
              </div>
              <div>
                <label htmlFor="f-ulabel" className="label">단위</label>
                <input id="f-ulabel" className="input" value={f.unitLabel} onChange={(e) => set('unitLabel', e.target.value)} placeholder="개" />
              </div>
            </div>
            <div>
              <span className="label">예산액 (자동 계산)</span>
              <div className="num flex h-[38px] items-center justify-end rounded-lg bg-slate-100 px-3 text-sm font-bold" aria-live="polite">{num(budget)}원</div>
            </div>
            <div>
              <label htmlFor="f-revised" className="label">추경 예산 <span className="font-normal text-ink-mute">(선택 — 입력 시 확정 예산)</span></label>
              <AmountInput id="f-revised" value={f.revised} onChange={(v) => set('revised', v)} placeholder="없음" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="f-note" className="label">비고</label>
              <input id="f-note" className="input" value={f.note} onChange={(e) => set('note', e.target.value)} />
            </div>
          </fieldset>

          {/* 집행 */}
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-bold text-brand">② 지출 집행</legend>
            <div>
              <label htmlFor="f-actual" className="label">결산액(집행액)</label>
              <AmountInput id="f-actual" value={f.actual} onChange={(v) => set('actual', v)} placeholder="미집행" />
            </div>
            <div>
              <label htmlFor="f-date" className="label">집행일자</label>
              <input id="f-date" type="date" className="input num" value={f.executedAt} onChange={(e) => set('executedAt', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <span className="label">결제수단</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="결제수단">
                {PAYMENT_METHODS.map((m) => (
                  <label key={m} className={`chip cursor-pointer justify-center ${f.paymentMethod === m ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub'}`}>
                    <input type="radio" name="pay" className="sr-only" checked={f.paymentMethod === m} onChange={() => set('paymentMethod', m)} />
                    {m}
                  </label>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="f-reason" className="label">지출 사유</label>
              <textarea id="f-reason" rows={3} className="input" value={f.reason} onChange={(e) => set('reason', e.target.value)} placeholder="무엇을, 왜, 어떻게 지출했는지 적어 주세요." />
            </div>
            {over > 0 && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 sm:col-span-2" role="alert">
                예산을 {num(over)}원 초과합니다 — 공개 뷰에 &lsquo;예산초과&rsquo;로 표시됩니다.
              </p>
            )}
          </fieldset>

          {/* 영수증 */}
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-bold text-brand">③ 영수증 증빙</legend>
            <div className="inline-flex w-fit rounded-lg bg-slate-100 p-1" role="tablist">
              {(['image', 'url'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={receiptTab === k}
                  onClick={() => setReceiptTab(k)}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-semibold ${receiptTab === k ? 'bg-white text-ink shadow-sm' : 'text-ink-sub'}`}
                >
                  {k === 'image' ? <ImagePlus className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                  {k === 'image' ? '이미지 업로드' : 'URL 등록'}
                </button>
              ))}
            </div>
            {receiptTab === 'image' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void handleFile(e.dataTransfer.files[0]);
                }}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-sm ${dragOver ? 'border-brand bg-brand-50' : 'border-line bg-slate-50'}`}
              >
                <Upload className="h-6 w-6 text-ink-mute" aria-hidden />
                <p className="text-ink-sub">영수증 사진을 끌어다 놓거나</p>
                <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? '처리 중…' : '파일 선택'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
                <p className="text-xs text-ink-mute">긴 변 1280px · JPEG로 자동 축소, 최대 1.5MB</p>
                {uploadError && <p className="text-xs font-semibold text-over" role="alert">{uploadError}</p>}
              </div>
            ) : (
              <div>
                <label htmlFor="f-url" className="label">영수증 URL</label>
                <div className="flex gap-2">
                  <input id="f-url" type="url" className="input" value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} placeholder="https://" aria-invalid={!!errors.receiptUrl} />
                  <button type="button" className="btn-secondary shrink-0" onClick={applyUrl}>등록</button>
                </div>
                {errors.receiptUrl && <p className="mt-1 text-xs text-over">{errors.receiptUrl}</p>}
              </div>
            )}
            {f.receipt && (
              <div className="flex items-center gap-3 rounded-xl border border-line p-3">
                {(f.receipt.kind === 'image' && f.receipt.dataUrl) || (f.receipt.kind === 'url' && f.receipt.url && isImageUrl(f.receipt.url)) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.receipt.kind === 'image' ? f.receipt.dataUrl : f.receipt.url} alt="영수증 미리보기" className="h-20 w-16 rounded border border-line object-cover" />
                ) : (
                  <span className="flex h-20 w-16 items-center justify-center rounded border border-line bg-slate-50"><Link2 className="h-5 w-5 text-ink-mute" /></span>
                )}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">{f.receipt.kind === 'image' ? '이미지 영수증' : 'URL 영수증'}</p>
                  <p className="truncate text-xs text-ink-sub">{f.receipt.kind === 'image' ? f.receipt.fileName ?? '업로드한 이미지' : f.receipt.url}</p>
                </div>
                <button type="button" className="btn-icon hover:text-over" aria-label="영수증 삭제" onClick={() => set('receipt', null)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </fieldset>

          {/* 상태 */}
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-brand">④ 정산 상태</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="정산 상태">
              {STORED_STATUSES.map((s) => (
                <label key={s} className={`chip cursor-pointer justify-center ${f.status === s ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-sub'}`}>
                  <input type="radio" name="status" className="sr-only" checked={f.status === s} onChange={() => set('status', s)} />
                  {s}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-sub">결산액이 확정 예산보다 크면 저장된 상태와 관계없이 &lsquo;예산초과&rsquo;로 표시됩니다.</p>
          </fieldset>
          <button type="submit" className="sr-only">저장</button>
        </form>
      </Modal>
      <ConfirmModal
        open={confirm === 'close'}
        title="입력을 취소할까요?"
        message="저장하지 않은 변경 내용이 사라집니다."
        confirmLabel="닫기"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onClose();
        }}
      />
      <ConfirmModal
        open={confirm === 'noReceipt'}
        title="영수증 없이 정산완료 처리할까요?"
        message="영수증이 등록되지 않은 항목입니다. 공개 뷰의 검사 패널에 '영수증 누락'으로 표시될 수 있습니다."
        confirmLabel="정산완료로 저장"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void doSave();
        }}
      />
    </>
  );
}
