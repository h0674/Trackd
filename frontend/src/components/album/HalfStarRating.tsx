import { useState } from 'react';
import { Star } from 'lucide-react';

interface HalfStarRatingProps {
  value: number;
  onChange?: (next: number) => void;
  size?: 'sm' | 'md' | 'lg';
  readOnly?: boolean;
  accent?: 'amber' | 'emerald';
}

export function HalfStarRating({
  value,
  onChange,
  size = 'md',
  readOnly = false,
  accent = 'emerald',
}: HalfStarRatingProps) {
  const [hoverVal, setHoverVal] = useState<number | null>(null);
  const displayed = hoverVal ?? value;

  const sizePx = size === 'sm' ? 14 : size === 'lg' ? 24 : 18;
  const activeColor = accent === 'amber' ? '#E5A93C' : '#34C77B';

  return (
    <div
      className="inline-flex items-center gap-0.5"
      onMouseLeave={() => !readOnly && setHoverVal(null)}
      role={readOnly ? 'img' : 'slider'}
      aria-label={`Rating ${value} out of 5 stars`}
      aria-valuenow={value}
      aria-valuemin={0.5}
      aria-valuemax={5}
    >
      {[1, 2, 3, 4, 5].map((starIdx) => {
        const full = displayed >= starIdx;
        const half = !full && displayed >= starIdx - 0.5;

        return (
          <div
            key={starIdx}
            className="relative inline-flex"
            style={{ width: sizePx, height: sizePx }}
          >
            {/* Empty background star */}
            <Star
              size={sizePx}
              className="text-[#2A2A34]"
              fill="#22222A"
              strokeWidth={1.6}
            />

            {/* Filled left half or full */}
            {(full || half) && (
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ width: full ? '100%' : '50%' }}
              >
                <Star
                  size={sizePx}
                  style={{ color: activeColor }}
                  fill={activeColor}
                  strokeWidth={1.6}
                />
              </div>
            )}

            {/* Interactive hit targets for 0.5 and 1.0 increments */}
            {!readOnly && onChange && (
              <>
                <button
                  type="button"
                  aria-label={`Rate ${starIdx - 0.5} stars`}
                  onMouseEnter={() => setHoverVal(starIdx - 0.5)}
                  onClick={() => onChange(starIdx - 0.5)}
                  className="absolute inset-y-0 left-0 w-1/2 cursor-pointer bg-transparent focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Rate ${starIdx} stars`}
                  onMouseEnter={() => setHoverVal(starIdx)}
                  onClick={() => onChange(starIdx)}
                  className="absolute inset-y-0 right-0 w-1/2 cursor-pointer bg-transparent focus:outline-none"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
