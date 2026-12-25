import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Flame, Sparkles, TrendingUp } from 'lucide-react';

export type WelcomeIntroMode = 'single' | 'onboarding';

interface WelcomeIntroProps {
  onComplete: () => void;
  mode?: WelcomeIntroMode;
  userName?: string;
}

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const AUTO_ADVANCE_MS = 3800;
const SLIDE_AUTO_ADVANCE_MS = 4500;

const HAS_LOGGED_IN_KEY = 'app_has_logged_in_before_v1';
const NEW_ACCOUNT_PENDING_KEY = 'app_new_account_welcome_pending_v1';

export function hasLoggedInBefore(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HAS_LOGGED_IN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHasLoggedInBefore(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAS_LOGGED_IN_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function markNewAccountWelcomePending(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NEW_ACCOUNT_PENDING_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function consumeNewAccountWelcomePending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const isPending = window.localStorage.getItem(NEW_ACCOUNT_PENDING_KEY) === '1';
    if (isPending) {
      window.localStorage.removeItem(NEW_ACCOUNT_PENDING_KEY);
    }
    return isPending;
  } catch {
    return false;
  }
}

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

const SLIDE_ACCENTS = [
  {
    eyebrow: 'Daily Tracking',
    title: 'Own Every Hour',
    description:
      'Turn ordinary days into clear insights. Log what matters in seconds and watch your day come into focus.',
    orbColor: 'rgba(77, 141, 255, 0.42)',
    orbSecondary: 'rgba(87, 214, 232, 0.34)',
  },
  {
    eyebrow: 'Goals & Consistency',
    title: 'Build Your Streak',
    description:
      'Set balanced targets for sleep, study, fitness, and screen time—and celebrate every 7-day milestone.',
    orbColor: 'rgba(249, 115, 22, 0.34)',
    orbSecondary: 'rgba(251, 191, 36, 0.24)',
  },
  {
    eyebrow: 'Insights & Sync',
    title: 'Grow Every Week',
    description:
      'Stay synced in real time across devices and get clear weekly summaries to keep improving calmly.',
    orbColor: 'rgba(75, 181, 135, 0.32)',
    orbSecondary: 'rgba(87, 214, 232, 0.34)',
  },
] as const;

function PulseOrbEmblem({ animateLetters = true }: { animateLetters?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.58 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: EASE_OUT_EXPO }}
      className="relative w-36 h-36 flex items-center justify-center mb-7"
    >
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

      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360 }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-3.5 rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(77, 141, 255, 0.65), rgba(87, 214, 232, 0.1) 40%, rgba(99, 102, 241, 0.55) 75%, rgba(77, 141, 255, 0.65))',
          padding: '1.5px',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      <motion.div
        initial={{ scale: 0.72, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.65, delay: 0.1, ease: EASE_OUT_EXPO }}
        className="relative w-20 h-20 rounded-[26px] flex items-center justify-center border border-white/15 backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(155deg, rgba(30, 58, 110, 0.72) 0%, rgba(10, 17, 34, 0.9) 100%)',
          boxShadow:
            '0 18px 44px rgba(10, 20, 48, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 0 36px rgba(77, 141, 255, 0.3)',
        }}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <defs>
            <linearGradient
              id="welcomePulseStroke"
              x1="0"
              y1="22"
              x2="44"
              y2="22"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#8FB8FF" />
              <stop offset="50%" stopColor="#57D6E8" />
              <stop offset="100%" stopColor="#4D8DFF" />
            </linearGradient>
          </defs>
          <motion.path
            d="M6 23H13.5L17.5 12L23 32L27.5 18L30.5 23H38"
            stroke="url(#welcomePulseStroke)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={animateLetters ? { pathLength: 0, opacity: 0.2 } : { pathLength: 1, opacity: 1 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.0, delay: 0.2, ease: EASE_OUT_EXPO }}
          />
        </svg>
      </motion.div>
    </motion.div>
  );
}

function StreakEmblem() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
      className="relative w-36 h-36 flex items-center justify-center mb-7"
    >
      {[0, 1].map((idx) => (
        <motion.span
          key={idx}
          aria-hidden="true"
          animate={{ opacity: [0.5, 0], scale: [0.75, 1.52] }}
          transition={{ duration: 2.4, delay: idx * 1.1, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full border border-[#F59E0B]/40"
        />
      ))}

      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-1 rounded-full border border-dashed border-[#F97316]/45"
      >
        <span
          className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#FBBF24]"
          style={{ boxShadow: '0 0 12px rgba(251, 191, 36, 0.95)' }}
        />
      </motion.div>

      <motion.div
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        className="relative w-20 h-20 rounded-[26px] flex items-center justify-center border border-[#FBBF24]/45 backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(155deg, rgba(249, 115, 22, 0.34) 0%, rgba(16, 24, 39, 0.92) 100%)',
          boxShadow:
            '0 18px 44px rgba(15, 10, 8, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 0 36px rgba(249, 115, 22, 0.32)',
        }}
      >
        <Flame
          className="w-10 h-10 text-[#FBBF24]"
          style={{ filter: 'drop-shadow(0 0 10px rgba(249, 115, 22, 0.85))' }}
        />
        <Sparkles className="w-4 h-4 text-[#FEF3C7] absolute top-2.5 right-2.5" />
      </motion.div>
    </motion.div>
  );
}

function InsightsEmblem() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
      className="relative w-36 h-36 flex items-center justify-center mb-7"
    >
      {[0, 1].map((idx) => (
        <motion.span
          key={idx}
          aria-hidden="true"
          animate={{ opacity: [0.5, 0], scale: [0.75, 1.52] }}
          transition={{ duration: 2.5, delay: idx * 1.15, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full border border-[#4BB587]/40"
        />
      ))}

      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360 }}
        transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-1 rounded-full border border-dashed border-[#57D6E8]/40"
      >
        <span
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#4BB587]"
          style={{ boxShadow: '0 0 12px rgba(75, 181, 135, 0.9)' }}
        />
      </motion.div>

      <div
        className="relative w-20 h-20 rounded-[26px] flex items-center justify-center border border-[#57D6E8]/35 backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(155deg, rgba(75, 181, 135, 0.28) 0%, rgba(10, 17, 34, 0.92) 100%)',
          boxShadow:
            '0 18px 44px rgba(10, 20, 48, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 0 36px rgba(75, 181, 135, 0.28)',
        }}
      >
        <TrendingUp
          className="w-10 h-10 text-[#57D6E8]"
          style={{ filter: 'drop-shadow(0 0 10px rgba(87, 214, 232, 0.65))' }}
        />
      </div>
    </motion.div>
  );
}

export function WelcomeIntro({ onComplete, mode = 'single', userName }: WelcomeIntroProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const isOnboarding = mode === 'onboarding';
  const activeMeta = SLIDE_ACCENTS[isOnboarding ? slideIndex : 0];
  const isLastSlide = !isOnboarding || slideIndex === SLIDE_ACCENTS.length - 1;

  // Auto-advance on standard 1-page welcome splash
  useEffect(() => {
    if (isOnboarding) return;
    const timer = window.setTimeout(() => {
      onComplete();
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [isOnboarding, onComplete]);

  // Gentle auto-advance across slides 1 -> 2 -> 3 in onboarding mode (pauses on slide 3)
  useEffect(() => {
    if (!isOnboarding || isLastSlide) return;
    const timer = window.setTimeout(() => {
      setDirection(1);
      setSlideIndex((prev) => Math.min(SLIDE_ACCENTS.length - 1, prev + 1));
    }, SLIDE_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [isOnboarding, isLastSlide, slideIndex]);

  const finishIntro = () => {
    onComplete();
  };

  const goToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(SLIDE_ACCENTS.length - 1, nextIdx));
    setDirection(clamped >= slideIndex ? 1 : -1);
    setSlideIndex(clamped);
  };

  const handlePrimaryAction = () => {
    if (isLastSlide) {
      finishIntro();
    } else {
      goToSlide(slideIndex + 1);
    }
  };

  return (
    <motion.div
      key={`welcome-${mode}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.045, filter: 'blur(10px)' }}
      transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
      className="min-h-[100dvh] w-full flex justify-center bg-[var(--bg-shell-outer)] overflow-hidden"
    >
      <div className="relative w-full max-w-[430px] min-h-[100dvh] bg-[#060A14] text-white px-6 pt-10 pb-8 pt-safe pb-safe flex flex-col items-center justify-between sm:border-x sm:border-[var(--border-subtle)] overflow-hidden">
        {/* Multi-layer moving aurora backdrop shifting color smoothly per slide */}
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: [0.35, 0.72, 0.5],
            scale: [0.88, 1.12, 1],
            x: [-24, 18, -8],
            y: [-16, 12, 0],
          }}
          transition={{ duration: 6.5, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 -left-24 w-[320px] h-[320px] rounded-full transition-colors duration-700"
          style={{
            background: `radial-gradient(closest-side, ${activeMeta.orbColor}, rgba(6, 10, 20, 0) 100%)`,
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: [0.25, 0.58, 0.35],
            scale: [0.9, 1.16, 0.96],
            x: [22, -16, 10],
            y: [18, -14, 4],
          }}
          transition={{ duration: 7.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute top-[28%] -right-28 w-[340px] h-[340px] rounded-full transition-colors duration-700"
          style={{
            background: `radial-gradient(closest-side, ${activeMeta.orbSecondary}, rgba(6, 10, 20, 0) 100%)`,
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={{ opacity: [0.2, 0.45, 0.28], scale: [0.95, 1.08, 1] }}
          transition={{ duration: 5.5, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
          className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 w-[380px] h-[280px] rounded-full"
          style={{
            background:
              'radial-gradient(closest-side, rgba(99, 102, 241, 0.34), rgba(77, 141, 255, 0.05) 65%, rgba(6, 10, 20, 0) 100%)',
          }}
        />

        {/* Subtle radial-masked grid texture */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.28 }}
          transition={{ duration: 1.1, ease: EASE_OUT_EXPO }}
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
            backgroundSize: '38px 38px',
            maskImage: 'radial-gradient(ellipse 72% 58% at 50% 44%, #000 18%, transparent 78%)',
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
            animate={{ opacity: [0, 0.85, 0], y: [12, -52], scale: [0.5, 1.15, 0.4] }}
            transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'easeOut' }}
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

        {/* Spacious Centered Hero Stage */}
        <div className="relative flex-1 w-full flex flex-col items-center justify-center text-center py-6">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={isOnboarding ? `slide-${slideIndex}` : 'single-slide'}
              custom={direction}
              initial={{ opacity: 0, x: isOnboarding ? direction * 36 : 0, filter: 'blur(6px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: isOnboarding ? direction * -36 : 0, filter: 'blur(6px)' }}
              transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
              className="flex flex-col items-center text-center w-full"
            >
              {/* Emblem per slide */}
              {(!isOnboarding || slideIndex === 0) && <PulseOrbEmblem />}
              {isOnboarding && slideIndex === 1 && <StreakEmblem />}
              {isOnboarding && slideIndex === 2 && <InsightsEmblem />}

              {/* Headline */}
              {!isOnboarding || slideIndex === 0 ? (
                <h1
                  aria-label="Welcome"
                  className="font-display text-[48px] leading-[1.04] font-bold tracking-[-0.04em] flex items-center justify-center"
                >
                  {WELCOME_LETTERS.map((char, idx) => (
                    <motion.span
                      key={`${char}-${idx}`}
                      initial={{ opacity: 0, y: 24, scale: 0.86, filter: 'blur(8px)' }}
                      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                      transition={{
                        duration: 0.56,
                        delay: 0.2 + idx * 0.05,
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
              ) : (
                <h1
                  className="font-display text-[36px] leading-[1.1] font-bold tracking-[-0.03em] bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      slideIndex === 1
                        ? 'linear-gradient(180deg, #FFFFFF 0%, #FEF3C7 55%, #FBBF24 100%)'
                        : 'linear-gradient(180deg, #FFFFFF 0%, #D1FAE5 52%, #57D6E8 100%)',
                  }}
                >
                  {activeMeta.title}
                </h1>
              )}

              {userName && slideIndex === 0 && isOnboarding && (
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.55 }}
                  className="mt-1.5 text-[15px] font-medium text-[#7CC4FF] truncate max-w-[280px]"
                >
                  Glad you&apos;re here, {userName}
                </motion.p>
              )}

              {/* Expanding Accent Beam */}
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.65, delay: 0.45, ease: EASE_OUT_EXPO }}
                className="w-28 h-[2px] rounded-full my-4 origin-center"
                style={{
                  background:
                    slideIndex === 1 && isOnboarding
                      ? 'linear-gradient(90deg, rgba(249,115,22,0) 0%, rgba(251,191,36,0.95) 50%, rgba(249,115,22,0) 100%)'
                      : 'linear-gradient(90deg, rgba(77,141,255,0) 0%, rgba(87,214,232,0.95) 50%, rgba(77,141,255,0) 100%)',
                  boxShadow:
                    slideIndex === 1 && isOnboarding
                      ? '0 0 14px rgba(251, 191, 36, 0.7)'
                      : '0 0 14px rgba(87, 214, 232, 0.7)',
                }}
              />

              {/* Eyebrow */}
              <p
                className="text-[12.5px] font-semibold uppercase tracking-[0.2em]"
                style={{
                  color:
                    slideIndex === 1 && isOnboarding
                      ? '#FCD34D'
                      : slideIndex === 2 && isOnboarding
                        ? '#6EE7B7'
                        : '#88D8EE',
                }}
              >
                {activeMeta.eyebrow}
              </p>

              {/* Supporting copy */}
              <p className="mt-3 max-w-[290px] text-[14.5px] leading-relaxed text-[#9DB1CE]">
                {activeMeta.description}
              </p>

              {/* Slide-specific playful micro-preview (onboarding mode only) */}
              {isOnboarding && slideIndex === 0 && (
                <div className="mt-6 flex items-center justify-center gap-2 text-[11.5px] text-white/70 font-medium">
                  <span>12h &amp; 24h clock</span>
                  <span className="text-[#57D6E8]">·</span>
                  <span>Fast logging</span>
                  <span className="text-[#57D6E8]">·</span>
                  <span>Real-time sync</span>
                </div>
              )}

              {isOnboarding && slideIndex === 1 && (
                <div className="mt-6 flex items-center gap-2.5" aria-hidden="true">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.35, delay: 0.2 + idx * 0.08, ease: EASE_OUT_EXPO }}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[10.5px] font-semibold"
                      style={{
                        background:
                          idx < 6
                            ? 'linear-gradient(135deg, #F59E0B 0%, #F97316 100%)'
                            : 'linear-gradient(135deg, #FBBF24 0%, #FB7185 100%)',
                        color: '#080D18',
                        boxShadow: '0 0 14px rgba(249, 115, 22, 0.45)',
                      }}
                    >
                      {d}
                    </motion.div>
                  ))}
                </div>
              )}

              {isOnboarding && slideIndex === 2 && (
                <div className="mt-6 h-12 flex items-end justify-center gap-2.5" aria-hidden="true">
                  {[36, 54, 48, 76, 100].map((pct, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ height: 6, opacity: 0.3 }}
                      animate={{ height: `${Math.round((pct / 100) * 44)}px`, opacity: 1 }}
                      transition={{ duration: 0.55, delay: 0.18 + idx * 0.08, ease: EASE_OUT_EXPO }}
                      className="w-3.5 rounded-t-md"
                      style={{
                        background: 'linear-gradient(180deg, #57D6E8 0%, #4D8DFF 100%)',
                        boxShadow: '0 0 12px rgba(87, 214, 232, 0.35)',
                      }}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Dock anchored cleanly with generous breathing room */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25, ease: EASE_OUT_EXPO }}
          className="relative z-10 w-full max-w-[330px] shrink-0 pt-5 pb-2 flex flex-col items-center gap-4"
        >
          {isOnboarding ? (
            <>
              {/* 3 Morphing Dots with Smooth Auto-Advance Fill */}
              <div className="flex items-center gap-2.5" role="tablist" aria-label="Welcome slides">
                {SLIDE_ACCENTS.map((_, idx) => {
                  const active = idx === slideIndex;
                  const completed = idx < slideIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Slide ${idx + 1}`}
                      onClick={() => goToSlide(idx)}
                      className="relative h-2 rounded-full overflow-hidden transition-all duration-300"
                      style={{
                        width: active ? 40 : 8,
                        background: completed
                          ? 'rgba(87, 214, 232, 0.7)'
                          : 'rgba(255, 255, 255, 0.16)',
                      }}
                    >
                      {active && (
                        <motion.span
                          key={`fill-${slideIndex}-${isLastSlide ? 'end' : 'auto'}`}
                          initial={{ width: isLastSlide ? '100%' : '0%' }}
                          animate={{ width: '100%' }}
                          transition={{
                            duration: isLastSlide ? 0.35 : SLIDE_AUTO_ADVANCE_MS / 1000,
                            ease: 'linear',
                          }}
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{
                            background:
                              slideIndex === 1
                                ? 'linear-gradient(90deg, #F59E0B, #FBBF24)'
                                : slideIndex === 2
                                  ? 'linear-gradient(90deg, #4BB587, #57D6E8)'
                                  : 'linear-gradient(90deg, #4D8DFF, #57D6E8)',
                            boxShadow:
                              slideIndex === 1
                                ? '0 0 10px rgba(251, 191, 36, 0.7)'
                                : '0 0 10px rgba(87, 214, 232, 0.7)',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Navigation Buttons */}
              <div className="w-full flex items-center justify-center gap-3">
                <AnimatePresence initial={false}>
                  {slideIndex > 0 && (
                    <motion.button
                      key="prev-slide-btn"
                      type="button"
                      layout
                      initial={{ opacity: 0, scale: 0.72, x: -10 }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.72, x: -10 }}
                      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                      onClick={() => goToSlide(slideIndex - 1)}
                      aria-label="Previous slide"
                      className="min-w-[50px] min-h-[50px] rounded-full inline-flex items-center justify-center border border-white/15 bg-white/[0.06] text-white/85 hover:bg-white/[0.12] active:scale-95 transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </motion.button>
                  )}
                </AnimatePresence>

                <motion.button
                  layout
                  type="button"
                  onClick={handlePrimaryAction}
                  transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                  className="relative overflow-hidden flex-1 min-h-[50px] px-7 rounded-full inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white active:scale-[0.97] transition-all"
                  style={
                    isLastSlide
                      ? {
                          background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
                          boxShadow: '0 12px 30px rgba(77, 141, 255, 0.38)',
                        }
                      : {
                          background:
                            slideIndex === 1
                              ? 'linear-gradient(135deg, rgba(249,115,22,0.28) 0%, rgba(251,191,36,0.22) 100%)'
                              : 'rgba(255, 255, 255, 0.08)',
                          border:
                            slideIndex === 1
                              ? '1px solid rgba(251, 191, 36, 0.44)'
                              : '1px solid rgba(255, 255, 255, 0.16)',
                          boxShadow:
                            '0 10px 26px rgba(10, 20, 48, 0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
                        }
                  }
                >
                  {/* Subtle flowing light sweep */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ x: '-140%' }}
                    animate={{ x: '220%' }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      repeatDelay: 1.6,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  />
                  <span className="relative z-10">{isLastSlide ? 'Get started' : 'Continue'}</span>
                  <motion.span
                    animate={{ x: [0, 4, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative z-10 inline-flex"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </motion.span>
                </motion.button>
              </div>
            </>
          ) : (
            <>
              <div className="w-44 h-[3px] rounded-full bg-white/10 overflow-hidden">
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
                className="relative overflow-hidden w-full min-h-[50px] px-7 rounded-full inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white border border-white/15 bg-white/[0.07] backdrop-blur-xl hover:bg-white/[0.12] active:scale-[0.97] transition-all"
                style={{
                  boxShadow:
                    '0 10px 28px rgba(10, 20, 48, 0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
                }}
              >
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-140%' }}
                  animate={{ x: '220%' }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    repeatDelay: 1.4,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/18 to-transparent"
                />
                <span className="relative z-10">Continue</span>
                <motion.span
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="relative z-10 inline-flex"
                >
                  <ArrowRight className="w-4 h-4 text-[#57D6E8]" />
                </motion.span>
              </button>
            </>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
