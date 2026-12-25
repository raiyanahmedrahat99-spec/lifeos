import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface ConfettiParticle {
  id: number;
  dx: number;
  dy: number;
  rotate: number;
  scale: number;
  color: string;
  shape: 'ribbon' | 'ember' | 'spark';
  delay: number;
  duration: number;
}

const FIERY_COLORS = [
  '#FBBF24', // gold flame
  '#F97316', // ember orange
  '#FB7185', // hot coral
  '#F59E0B', // amber
  '#FEF3C7', // white-hot spark
  '#EF4444', // crimson ember
  '#57D6E8', // subtle app cyan accent
];

const PARTICLES: ConfettiParticle[] = Array.from({ length: 28 }, (_, i) => {
  const angleDeg = -165 + (i / 27) * 150 + ((i % 3) - 1) * 8;
  const rad = (angleDeg * Math.PI) / 180;
  const speed = 58 + ((i * 29) % 74);
  const dx = Math.cos(rad) * speed;
  const dy = Math.sin(rad) * speed - 18 - ((i * 13) % 24);
  const shape: ConfettiParticle['shape'] =
    i % 3 === 0 ? 'ribbon' : i % 3 === 1 ? 'ember' : 'spark';

  return {
    id: i,
    dx,
    dy,
    rotate: (i % 2 === 0 ? 1 : -1) * (120 + ((i * 43) % 220)),
    scale: 0.75 + ((i * 17) % 55) / 100,
    color: FIERY_COLORS[i % FIERY_COLORS.length],
    shape,
    delay: (i % 7) * 0.028,
    duration: 1.05 + ((i * 19) % 45) / 100,
  };
});

interface FieryStreakConfettiProps {
  /** Incrementing key that fires a fresh celebratory burst when > 0. */
  burstKey: number;
}

export function FieryStreakConfetti({ burstKey }: FieryStreakConfettiProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion || burstKey <= 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-visible z-20"
    >
      <AnimatePresence mode="popLayout">
        <div key={burstKey} className="relative w-full h-full">
          {/* Warm expanding shockwave ring */}
          <motion.span
            initial={{ opacity: 0.75, scale: 0.6 }}
            animate={{ opacity: 0, scale: 2.35 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-2xl border-2"
            style={{
              borderColor: '#FBBF24',
              boxShadow: '0 0 24px rgba(249, 115, 22, 0.65)',
            }}
          />

          {/* Fiery radial confetti ribbons, embers & sparks */}
          {PARTICLES.map((p) => (
            <motion.span
              key={p.id}
              initial={{
                opacity: 0,
                x: 0,
                y: 0,
                scale: 0.3,
                rotate: p.shape === 'spark' ? 45 : 0,
              }}
              animate={{
                opacity: [0, 1, 1, 0],
                x: [0, p.dx * 0.78, p.dx * 1.06],
                y: [0, p.dy, p.dy + 42],
                scale: [0.3, p.scale, p.scale * 0.7],
                rotate:
                  p.shape === 'spark'
                    ? [45, 45 + p.rotate * 0.65, 45 + p.rotate]
                    : [0, p.rotate * 0.65, p.rotate],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{
                width: p.shape === 'ribbon' ? 7 : p.shape === 'spark' ? 5 : 6,
                height: p.shape === 'ribbon' ? 3 : p.shape === 'spark' ? 5 : 6,
                borderRadius: p.shape === 'ember' ? '9999px' : p.shape === 'ribbon' ? '2px' : '1px',
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
              }}
            />
          ))}
        </div>
      </AnimatePresence>
    </div>
  );
}
