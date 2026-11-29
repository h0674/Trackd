interface ScoreBadgeProps {
  label: string;
  score: number | null;
  count?: number;
  variant: 'critic' | 'audience';
  compact?: boolean;
}

export function ScoreBadge({
  label,
  score,
  count,
  variant,
  compact = false,
}: ScoreBadgeProps) {
  const borderClass =
    variant === 'critic' ? 'border-[#E5A93C]/35 bg-[#E5A93C]/10' : 'border-[#34C77B]/35 bg-[#34C77B]/10';
  const textClass = variant === 'critic' ? 'text-[#E5A93C]' : 'text-[#34C77B]';

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs ${borderClass}`}
      >
        <span className="text-[#A6A096]">{label}</span>
        <span className={`font-mono-num font-semibold ${textClass}`}>
          {score !== null ? score : '—'}
        </span>
      </div>
    );
  }

  return (
    <div className={`rounded-md border px-3.5 py-2.5 ${borderClass}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium text-[#A6A096]">{label}</span>
        {count !== undefined && (
          <span className="font-mono-num text-[11px] text-[#767169]">
            {count} {count === 1 ? 'rating' : 'ratings'}
          </span>
        )}
      </div>
      <div className={`font-mono-num mt-1 text-2xl font-semibold ${textClass}`}>
        {score !== null ? score : '—'}
        {score !== null && (
          <span className="ml-0.5 text-xs font-normal text-[#767169]">/100</span>
        )}
      </div>
    </div>
  );
}
