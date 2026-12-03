import { AlertTriangle, CheckCircle2, CircleDashed, Clock, FileSearch } from 'lucide-react';
import type { ItemStatus } from '@/lib/types';

const STYLE: Record<ItemStatus, { cls: string; Icon: typeof Clock }> = {
  예산편성: { cls: 'bg-slate-100 text-slate-700 ring-slate-200', Icon: CircleDashed },
  지출대기: { cls: 'bg-amber-50 text-amber-800 ring-amber-200', Icon: Clock },
  영수증검토: { cls: 'bg-sky-50 text-sky-800 ring-sky-200', Icon: FileSearch },
  정산완료: { cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200', Icon: CheckCircle2 },
  예산초과: { cls: 'bg-red-50 text-red-700 ring-red-200', Icon: AlertTriangle },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const { cls, Icon } = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {status}
    </span>
  );
}
