import { cn } from '@/src/lib/utils';

interface ProgressProps {
  value: number;
  className?: string;
  barClassName?: string;
}

export function Progress({ value, className, barClassName }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        'h-2 w-full overflow-hidden rounded-full bg-slate-100',
        className
      )}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-200',
          clamped >= 75 ? 'bg-emerald-600' : clamped >= 50 ? 'bg-amber-500' : 'bg-red-500',
          barClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
