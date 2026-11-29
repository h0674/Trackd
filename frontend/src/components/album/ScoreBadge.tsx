interface ScoreBadgeProps {
  label?: string;
  score?: number | null;
  avgStars?: number | null;
  count?: number;
  compact?: boolean;
}

export function ScoreBadge({
  label = 'Rating',
  score = null,
  avgStars = null,
  count,
  compact = false,
}: ScoreBadgeProps) {
  const borderClass = 'border-[#38E08D]/35 bg-[#38E08D]/10';
  const textClass = 'text-[#38E08D]';

  const stars =
    avgStars !== undefined && avgStars !== null
      ? avgStars
      : score !== undefined && score !== null
      ? score / 20
      : null;

  if (compact) {
    return (
      <div
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] ${borderClass}`}
      >
        <span className="text-[#A9A6B3]">{label}</span>
        <span className={`font-mono-num whitespace-nowrap font-semibold ${textClass}`}>
          {stars !== null ? `${stars.toFixed(1)} / 5` : '—'}
        </span>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border px-4 py-2.5 ${borderClass}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium text-[#A9A6B3]">{label}</span>
        {count !== undefined && (
          <span className="font-mono-num text-[11px] text-[#8D8A9B]">
            {count} {count === 1 ? 'rating' : 'ratings'}
          </span>
        )}
      </div>
      <div className={`font-mono-num mt-1 text-2xl font-bold ${textClass}`}>
        {stars !== null ? stars.toFixed(1) : '—'}
        {stars !== null && (
          <span className="ml-1 text-xs font-normal text-[#8D8A9B]">/ 5</span>
        )}
      </div>
    </div>
  );
}
