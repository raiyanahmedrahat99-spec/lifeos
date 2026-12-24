import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

interface WelcomeIntroProps {
  onComplete: () => void;
}

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const AUTO_ADVANCE_MS = 3800;

const WELCOME_LETTERS = ['W', 'e', 'l', 'c', 'o', 'm', 'e'];

const PARTICLES = [
  { left: '12%', top: '76%', size: 3, delay: 0.1, dur: 4.2, color: '#57D6E8' },
  { left: '24%', top: '62%', size: 2.5, delay: 0.4, dur: 4.8, color: '#4D8DFF' },
  { left: '36%', top: '82%', size: 3.5, delay: 0.2, dur: 3.9, color: '#8FB8FF' },
  { left: '48%', top: '70%', size: 2, delay: 0.7, dur: 5.0, color: '#57D6E8' },
  { left: '62%', top: '78%', size: 3, delay: 0.3, dur: 4.4, color: '#7D9CFF' },
  { left: '75%', top: '66%', size: 2.5, delay: 0.6, dur: 4.6, color: '#57D6E8' },
  { left: '86%', top: '80%', size: 3, delay: 0.15, dur: 4.1, color: '#4D8DFF' },
  { left: '18%', top: '34%', size: 2, delay: 0.5, dur: 5.2, color: '#8FB8FF' },
  { left: '82%', top: '28%', size: 2.5, delay: 0.25, dur: 4.9, color: '#57D6E8' },
  { left: '68%', top: '20%', size: 2, delay: 0.8, dur: 5.4, color: '#6D83FF' },
  { left: '30%', top: '22%', size: 2, delay: 0.35, dur: 4.7, color: '#57D6E8' },
  { left: '54%', top: '16%', size: 2.5, delay: 0.55, dur: 5.1, color: '#4D8DFF' },
];

export function WelcomeIntro({ onComplete }: WelcomeIntroProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      key="welcome-intro"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.045, filter: 'blur(10px)' }}
      transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
      className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)] overflow-hidden"
    >
      <div className="relative w-full max-w-[430px] min-h-[100dvh] bg-[#060A14] text-white px-6 py-10 pt-safe pb-safe flex flex-col items-center justify-between sm:border-x sm:border-[var(--border-subtle)] overflow-hidden">
        {/* Multi-layer moving aurora backdrop */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{
            opacity: [0.35, 0.75, 0.5],
            scale: [0.85, 1.12, 1],
            x: [-24, 18, -8],
            y: [-16, 12, 0],
          }}
          transition={{ duration: 6, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 -left-24 w-[320px] h-[320px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(77, 141, 255, 0.42), rgba(77, 141, 255, 0.08) 60%, rgba(6, 10, 20, 0) 100%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.75 }}
          animate={{
            opacity: [0.25, 0.6, 0.35],
            scale: [0.9, 1.16, 0.96],
            x: [22, -16, 10],
            y: [18, -14, 4],
          }}
          transition={{ duration: 7, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute top-[28%] -right-28 w-[340px] h-[340px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(87, 214, 232, 0.34), rgba(56, 189, 248, 0.06) 62%, rgba(6, 10, 20, 0) 100%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.2, 0.48, 0.28], scale: [0.95, 1.08, 1] }}
          transition={{ duration: 5.5, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 w-[380px] h-[280px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(99, 102, 241, 0.36), rgba(77, 141, 255, 0.06) 65%, rgba(6, 10, 20, 0) 100%)',
          }}
        />

        {/* Subtle radial-masked grid texture */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.28 }}
          transition={{ duration: 1.2, ease: EASE_OUT_EXPO }}
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
            backgroundSize: '38px 38px',
            maskImage:
              'radial-gradient(ellipse 72% 58% at 50% 44%, #000 18%, transparent 78%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 72% 58% at 50% 44%, #000 18%, transparent 78%)',
          }}
        />

        {/* Floating luminous particles */}
        {PARTICLES.map((p, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            initial={{ opacity: 0, y: 12, scale: 0.4 }}
            animate={{
              opacity: [0, 0.85, 0],
              y: [12, -52],
              scale: [0.5, 1.15, 0.4],
            }}
            transition={{
              duration: p.dur,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className="pointer-events-none absolute rounded-full"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              boxShadow: `0 0 10px ${p.color}`,
            }}
          />
        ))}

        {/* Top subtle spacer for vertical balance */}
        <div className="relative h-6 w-full" aria-hidden="true" />

        {/* Center Hero Stage */}
        <div className="relative flex flex-col items-center text-center w-full -mt-4">
          {/* Layered Orbital Emblem */}
          <motion.div
            initial={{ opacity: 0, scale: 0.55 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
            className="relative w-36 h-36 flex items-center justify-center mb-8"
          >
            {/* Expanding sonar rings */}
            {[0, 1].map((ringIdx) => (
              <motion.span
                key={ringIdx}
                aria-hidden="true"
                initial={{ opacity: 0.6, scale: 0.72 }}
                animate={{ opacity: [0.55, 0], scale: [0.72, 1.55] }}
                transition={{
                  duration: 2.6,
                  delay: ringIdx * 1.15,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                className="absolute inset-0 rounded-full border border-[#57D6E8]/40"
              />
            ))}

            {/* Outer spinning orbital ring with glowing nodes */}
            <motion.div
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border border-dashed border-[#4D8DFF]/45"
            >
              <span
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#57D6E8]"
                style={{ boxShadow: '0 0 14px rgba(87, 214, 232, 0.95)' }}
              />
              <span
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#4D8DFF]"
                style={{ boxShadow: '0 0 10px rgba(77, 141, 255, 0.9)' }}
              />
            </motion.div>

            {/* Inner counter-spinning gradient halo ring */}
            <motion.div
              aria-hidden="true"
              animate={{ rotate: -360 }}
              transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-3.5 rounded-full"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(77, 141, 255, 0.65), rgba(87, 214, 232, 0.1) 40%, rgba(99, 102, 241, 0.55) 75%, rgba(77, 141, 255, 0.65))',
                padding: '1.5px',
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />

            {/* Central glass medallion */}
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="relative w-20 h-20 rounded-[26px] flex items-center justify-center border border-white/15 backdrop-blur-xl"
              style={{
                background:
                  'linear-gradient(155deg, rgba(30, 58, 110, 0.72) 0%, rgba(10, 17, 34, 0.9) 100%)',
                boxShadow:
                  '0 18px 44px rgba(10, 20, 48, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 0 36px rgba(77, 141, 255, 0.3)',
              }}
            >
              {/* Animated self-drawing pulse wave SVG */}
              <svg
                width="44"
                height="44"
                viewBox="0 0 44 44"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="pulseStroke" x1="0" y1="22" x2="44" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#8FB8FF" />
                    <stop offset="50%" stopColor="#57D6E8" />
                    <stop offset="100%" stopColor="#4D8DFF" />
                  </linearGradient>
                </defs>
                <motion.path
                  d="M6 23H13.5L17.5 12L23 32L27.5 18L30.5 23H38"
                  stroke="url(#pulseStroke)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.05, delay: 0.25, ease: EASE_OUT_EXPO }}
                />
              </svg>
            </motion.div>
          </motion.div>

          {/* Sculptural Letter-by-Letter Welcome Title */}
          <h1
            aria-label="Welcome"
            className="font-display text-[52px] leading-[1.04] font-bold tracking-[-0.04em] flex items-center justify-center"
          >
            {WELCOME_LETTERS.map((char, idx) => (
              <motion.span
                key={`${char}-${idx}`}
                initial={{ opacity: 0, y: 26, scale: 0.85, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                transition={{
                  duration: 0.62,
                  delay: 0.34 + idx * 0.055,
                  ease: EASE_OUT_EXPO,
                }}
                className="inline-block bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFFFFF 0%, #D9E8FF 52%, #7CC4FF 100%)',
                }}
              >
                {char}
              </motion.span>
            ))}
          </h1>

          {/* Expanding Accent Beam */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.72, delay: 0.82, ease: EASE_OUT_EXPO }}
            className="w-28 h-[2px] rounded-full my-4 origin-center"
            style={{
              background:
                'linear-gradient(90deg, rgba(77,141,255,0) 0%, rgba(87,214,232,0.95) 50%, rgba(77,141,255,0) 100%)',
              boxShadow: '0 0 14px rgba(87, 214, 232, 0.7)',
            }}
          />

          {/* Daily Tracking Headline */}
          <motion.p
            initial={{ opacity: 0, y: 14, letterSpacing: '0.06em', filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '0.2em', filter: 'blur(0px)' }}
            transition={{ duration: 0.68, delay: 0.96, ease: EASE_OUT_EXPO }}
            className="text-[13px] font-semibold uppercase text-[#88D8EE]"
          >
            Daily Tracking
          </motion.p>

          {/* Supporting copy */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 1.15, ease: EASE_OUT_EXPO }}
            className="mt-3 max-w-[270px] text-[14.5px] leading-relaxed text-[#9DB1CE]"
          >
            Organize every hour, log your activities, and stay synced in real time.
          </motion.p>
        </div>

        {/* Bottom Auto-Progress Bar & Continue Action */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.32, ease: EASE_OUT_EXPO }}
          className="relative w-full flex flex-col items-center gap-4 pb-2"
        >
          <div className="w-40 h-[3px] rounded-full bg-white/10 overflow-hidden">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: AUTO_ADVANCE_MS / 1000, ease: 'linear' }}
              className="h-full rounded-full"
              style={{
                background: 'linear-gradient(90deg, #4D8DFF 0%, #57D6E8 100%)',
                boxShadow: '0 0 10px rgba(87, 214, 232, 0.7)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="min-h-[46px] px-7 rounded-full inline-flex items-center gap-2 text-[14px] font-semibold text-white border border-white/15 bg-white/[0.06] backdrop-blur-xl hover:bg-white/[0.11] active:scale-[0.97] transition-all"
            style={{
              boxShadow: '0 8px 28px rgba(10, 20, 48, 0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
            }}
          >
            <span>Continue</span>
            <ArrowRight className="w-4 h-4 text-[#57D6E8]" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
