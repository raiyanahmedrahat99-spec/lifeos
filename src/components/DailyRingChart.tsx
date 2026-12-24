import { motion } from 'framer-motion';
import type { CategoryBreakdownItem } from '../types';
import { MINUTES_PER_DAY, formatDuration } from '../utils/timeUtils';

interface DailyRingChartProps {
  recordedMinutes: number;
  unrecordedMinutes: number;
  coveragePercent: number;
  categoryBreakdown: CategoryBreakdownItem[];
  size?: number;
  strokeWidth?: number;
}

export function DailyRingChart({
  recordedMinutes,
  unrecordedMinutes,
  coveragePercent,
  categoryBreakdown,
  size = 192,
  strokeWidth = 15,
}: DailyRingChartProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativeFraction = 0;
  const segments = categoryBreakdown
    .filter((item) => item.minutes > 0)
    .map((item) => {
      const fraction = Math.min(item.minutes / MINUTES_PER_DAY, Math.max(0, 1 - cumulativeFraction));
      const startFraction = cumulativeFraction;
      cumulativeFraction += fraction;
      return {
        id: item.categoryId,
        color: item.colorHex,
        label: item.categoryName,
        minutes: item.minutes,
        length: Math.max(0, circumference * fraction),
        offset: -circumference * startFraction,
      };
    });

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Subtle 3D halo behind the ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(77, 141, 255, 0.14) 0%, rgba(87, 214, 232, 0.05) 55%, rgba(0, 0, 0, 0) 75%)',
        }}
      />

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 relative"
        role="img"
        aria-label={`Daily 24-hour recording ring: ${formatDuration(recordedMinutes)} recorded, ${formatDuration(unrecordedMinutes)} not recorded`}
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
          strokeWidth={strokeWidth}
        />

        {segments.map((seg) => (
          <motion.circle
            key={seg.id}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${circumference}`, strokeDashoffset: seg.offset, opacity: 0.4 }}
            animate={{ strokeDasharray: `${seg.length} ${circumference}`, strokeDashoffset: seg.offset, opacity: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
        <span className="text-[11px] font-medium text-[var(--text-muted)] tracking-wide">
          Completed
        </span>
        <span className="font-display text-[23px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums leading-tight mt-0.5">
          {formatDuration(recordedMinutes)}
        </span>
        <span className="text-[11.5px] font-mono text-[var(--accent-secondary)] tabular-nums mt-0.5">
          {coveragePercent.toFixed(1)}% of 24h
        </span>
      </div>
    </div>
  );
}
