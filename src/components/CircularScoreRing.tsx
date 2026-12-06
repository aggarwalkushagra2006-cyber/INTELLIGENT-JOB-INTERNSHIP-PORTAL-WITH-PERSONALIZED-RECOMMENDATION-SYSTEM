import React, { useId } from 'react';

interface CircularScoreRingProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const CircularScoreRing: React.FC<CircularScoreRingProps> = ({
  score,
  size = 'md',
  label,
}) => {
  const gradId = useId();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  const dims =
    size === 'sm'
      ? { box: 52, stroke: 4.5, text: 'text-xs', sub: 'text-[9px]' }
      : size === 'lg'
      ? { box: 92, stroke: 7, text: 'text-xl', sub: 'text-[10px]' }
      : { box: 64, stroke: 5.5, text: 'text-sm', sub: 'text-[9px]' };

  const radius = (dims.box - dims.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeStart =
    clamped >= 75
      ? 'var(--ring-high-start)'
      : clamped >= 50
      ? 'var(--ring-mid-start)'
      : 'var(--ring-low-start)';
  const strokeEnd =
    clamped >= 75
      ? 'var(--ring-high-end)'
      : clamped >= 50
      ? 'var(--ring-mid-end)'
      : 'var(--ring-low-end)';

  return (
    <div className="inline-flex flex-col items-center justify-center shrink-0">
      <div
        className="relative inline-flex items-center justify-center dark-ring-glow"
        style={{ width: dims.box, height: dims.box }}
      >
        <svg
          width={dims.box}
          height={dims.box}
          viewBox={`0 0 ${dims.box} ${dims.box}`}
          className="-rotate-90"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{ stopColor: strokeStart }} />
              <stop offset="100%" style={{ stopColor: strokeEnd }} />
            </linearGradient>
          </defs>
          <circle
            cx={dims.box / 2}
            cy={dims.box / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={dims.stroke}
            className="text-[#E7E9F4] dark:text-white/10"
          />
          <circle
            cx={dims.box / 2}
            cy={dims.box / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={dims.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className={`${dims.text} font-extrabold text-[#172033] dark:text-white tabular-nums`}>
            {clamped}%
          </span>
          {size === 'lg' && (
            <span className="text-[9px] font-semibold text-[#64748B] dark:text-slate-400 mt-0.5 uppercase tracking-wider">
              Match
            </span>
          )}
        </div>
      </div>
      {label && (
        <span className={`${dims.sub} font-semibold text-[#64748B] dark:text-slate-400 mt-1`}>
          {label}
        </span>
      )}
    </div>
  );
};
