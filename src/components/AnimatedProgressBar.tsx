import { motion } from 'framer-motion';

interface AnimatedProgressBarProps {
  /** Target fill percentage from 0 to 100. */
  value: number;
  /** Solid color (hex or CSS variable) when gradient is not provided. */
  color?: string;
  /** Optional CSS linear-gradient string for the fill. */
  gradient?: string;
  /** Bar height preset. */
  height?: 'xs' | 'sm' | 'md' | 'lg';
  /** Entrance stagger delay in seconds. */
  delay?: number;
  /** Animation duration in seconds. */
  duration?: number;
  /** Optional vertical reference marker (0-100), e.g. elapsed time of day. */
  markerPercent?: number;
  /** Show continuous glossy light sweep over the filled segment. */
  shimmer?: boolean;
  /** Show subtle luminous beacon at the leading edge when filled. */
  showTip?: boolean;
  /** Ensure a minimal visible sliver when value is > 0. */
  minVisiblePercent?: number;
  /** Accessible label. */
  ariaLabel?: string;
  className?: string;
}

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

const HEIGHT_CLASS: Record<NonNullable<AnimatedProgressBarProps['height']>, string> = {
  xs: 'h-1.5',
  sm: 'h-2',
  md: 'h-2.5',
  lg: 'h-3.5',
};

export function AnimatedProgressBar({
  value,
  color = 'var(--accent-primary)',
  gradient,
  height = 'sm',
  delay = 0.08,
  duration = 0.95,
  markerPercent,
  shimmer = true,
  showTip = false,
  minVisiblePercent = 0,
  ariaLabel,
  className = '',
}: AnimatedProgressBarProps) {
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const targetWidth = safeValue > 0 ? Math.max(safeValue, minVisiblePercent) : 0;
  const fillBackground = gradient || color;
  const glowColor = gradient ? 'rgba(87, 214, 232, 0.45)' : color;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safeValue)}
      className={`relative w-full ${HEIGHT_CLASS[height]} rounded-full overflow-hidden border border-white/[0.06] ${className}`}
      style={{
        background: 'rgba(148, 163, 184, 0.14)',
        boxShadow: 'inset 0 1px 2px rgba(2, 6, 18, 0.48)',
      }}
    >
      {/* Animated fill from 0% -> target% */}
      <motion.div
        className="relative h-full rounded-full overflow-hidden"
        initial={{ width: '0%', opacity: 0.6 }}
        animate={{ width: `${targetWidth}%`, opacity: safeValue > 0 ? 1 : 0 }}
        transition={{
          width: { duration, delay, ease: EASE_OUT_EXPO },
          opacity: { duration: 0.28, delay },
        }}
        style={{
          background: fillBackground,
          boxShadow:
            safeValue > 0
              ? `0 0 14px color-mix(in srgb, ${glowColor} 55%, transparent)`
              : 'none',
        }}
      >
        {/* Top glossy specular bevel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[45%] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 100%)',
          }}
        />

        {/* Continuous liquid shimmer sweep */}
        {shimmer && safeValue > 2 && (
          <motion.div
            aria-hidden="true"
            initial={{ x: '-120%' }}
            animate={{ x: '240%' }}
            transition={{
              duration: 2.4,
              delay: delay + duration * 0.45,
              repeat: Infinity,
              repeatDelay: 1.8,
              ease: [0.4, 0, 0.2, 1],
            }}
            className="pointer-events-none absolute inset-y-0 w-[46%]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.42) 50%, rgba(255,255,255,0) 100%)',
            }}
          />
        )}

        {/* Luminous leading-edge tip */}
        {showTip && safeValue > 1.5 && (
          <motion.span
            aria-hidden="true"
            animate={{ opacity: [0.75, 1, 0.75], scale: [0.92, 1.15, 0.92] }}
            transition={{
              duration: 1.9,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute right-[2px] top-1/2 -translate-y-1/2 rounded-full bg-white"
            style={{
              width: height === 'lg' ? 8 : 5,
              height: height === 'lg' ? 8 : 5,
              boxShadow: `0 0 8px #FFFFFF, 0 0 12px ${glowColor}`,
            }}
          />
        )}
      </motion.div>

      {/* Optional live marker needle (e.g. current time elapsed today) */}
      {markerPercent !== undefined && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scaleY: 0.4 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ duration: 0.45, delay: delay + 0.25, ease: EASE_OUT_EXPO }}
          className="pointer-events-none absolute top-0 bottom-0 w-[2px] rounded-full bg-white/90"
          style={{
            left: `${Math.min(99.2, Math.max(0.8, markerPercent))}%`,
            boxShadow: '0 0 6px rgba(255, 255, 255, 0.75)',
          }}
        />
      )}
    </div>
  );
}
