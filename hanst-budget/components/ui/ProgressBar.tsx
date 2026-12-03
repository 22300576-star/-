export function ProgressBar({ value, color = '#003876', label }: { value: number; color?: string; label?: string }) {
  const over = value > 100;
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={Math.round(value * 10) / 10}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${width}%`, backgroundColor: over ? '#DC2626' : color }} />
    </div>
  );
}
