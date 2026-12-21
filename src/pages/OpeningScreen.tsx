import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ArrowRight, Compass } from 'lucide-react';
import { UNIVERSE_LIST } from '../themes/themeConfig';

interface OpeningScreenProps {
  onStartJourney: () => void;
  onDirectSignIn: () => void;
}

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  onStartJourney,
  onDirectSignIn,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [transitioning, setTransitioning] = useState(false);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [focusedRealmIndex, setFocusedRealmIndex] = useState<number>(1);

  const stars = useMemo(
    () =>
      Array.from({ length: 54 }, (_, i) => ({
        id: i,
        left: `${((i * 19.7) % 96) + 2}%`,
        top: `${((i * 31.3) % 94) + 3}%`,
        size: (i % 3) + 1.5,
        opacity: 0.25 + ((i * 7) % 60) / 100,
        duration: 3.5 + (i % 5) * 1.1,
        delay: (i % 8) * 0.35,
      })),
    []
  );

  useEffect(() => {
    if (!containerRef.current || prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        '.opening-kicker',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65 }
      )
        .fromTo(
          '.opening-headline-line',
          { y: 36, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.78, stagger: 0.14 },
          '-=0.35'
        )
        .fromTo(
          '.opening-subtitle',
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65 },
          '-=0.35'
        )
        .fromTo(
          '.opening-cta',
          { y: 20, opacity: 0, scale: 0.96 },
          { y: 0, opacity: 1, scale: 1, duration: 0.6 },
          '-=0.3'
        )
        .fromTo(
          '.opening-constellation',
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
          '-=0.35'
        );
    }, containerRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointerOffset({ x: nx * 28, y: ny * 22 });
  };

  const handleLaunch = () => {
    if (transitioning) return;
    setTransitioning(true);
    if (prefersReducedMotion || !contentRef.current) {
      onStartJourney();
      return;
    }
    gsap.to(contentRef.current, {
      y: -28,
      opacity: 0,
      scale: 0.97,
      duration: 0.52,
      ease: 'power2.inOut',
      onComplete: onStartJourney,
    });
  };

  const activePreviewRealm = UNIVERSE_LIST[focusedRealmIndex] || UNIVERSE_LIST[1];

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between"
      style={{
        background:
          'radial-gradient(ellipse at 50% 25%, #162147 0%, #090d1c 58%, #040712 100%)',
        color: '#f8fafc',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Interactive Parallax Atmospheric Starfield & Nebula */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <motion.div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[440px] rounded-full blur-3xl opacity-35"
          animate={{
            x: pointerOffset.x * 1.1,
            y: pointerOffset.y * 0.9,
          }}
          transition={{ type: 'spring', stiffness: 60, damping: 20 }}
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.45) 0%, rgba(167, 139, 250, 0.22) 55%, transparent 78%)',
          }}
        />
        <motion.div
          className="absolute -bottom-32 right-[12%] w-[520px] h-[360px] rounded-full blur-3xl opacity-25"
          animate={{
            x: -pointerOffset.x * 0.8,
            y: -pointerOffset.y * 0.8,
          }}
          transition={{ type: 'spring', stiffness: 60, damping: 20 }}
          style={{
            background:
              'radial-gradient(circle, rgba(250, 204, 21, 0.35) 0%, rgba(232, 111, 51, 0.14) 58%, transparent 78%)',
          }}
        />

        {/* Subtle geometric orbital rings */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.12]"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="720" cy="450" r="240" fill="none" stroke="#93c5fd" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="720" cy="450" r="390" fill="none" stroke="#c4b5fd" strokeWidth="1" />
          <circle cx="720" cy="450" r="560" fill="none" stroke="#93c5fd" strokeWidth="0.75" strokeDasharray="2 10" />
        </svg>

        {stars.map((s) => (
          <motion.span
            key={s.id}
            className="absolute rounded-full bg-white"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
            }}
            animate={
              prefersReducedMotion
                ? { opacity: s.opacity }
                : { opacity: [s.opacity * 0.35, s.opacity, s.opacity * 0.35], scale: [1, 1.35, 1] }
            }
            transition={{
              duration: s.duration,
              delay: s.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Top Bar Contract: 3 clean zones */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-6 flex items-center justify-between gap-8">
        <span
          className="text-lg font-extrabold tracking-wider whitespace-nowrap shrink-0"
          style={{ fontFamily: "'Outfit', sans-serif", color: '#f8fafc' }}
        >
          MY ERA
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={handleLaunch}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Explore Universes
          </button>
          <button
            type="button"
            onClick={onDirectSignIn}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Account Access
          </button>
        </nav>

        <button
          type="button"
          onClick={onDirectSignIn}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-sky-300/30 bg-white/5 hover:bg-white/10 text-slate-100 transition-colors whitespace-nowrap shrink-0"
        >
          Sign In
        </button>
      </header>

      {/* Center Cinematic Hero */}
      <main
        ref={contentRef}
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-10 text-center max-w-5xl mx-auto"
      >
        <p className="opening-kicker text-xs sm:text-sm font-medium tracking-widest text-sky-300/90 mb-6">
          Every Moment. Every Goal. Every Version of You.
        </p>

        <h1
          className="font-extrabold tracking-tight leading-[1.06] text-white"
          style={{
            fontFamily: "'Outfit', sans-serif",
            fontSize: 'clamp(2.4rem, 5.6vw, 4.75rem)',
            textWrap: 'balance',
          }}
        >
          <span className="opening-headline-line block">YOUR LIFE.</span>
          <span className="opening-headline-line block text-sky-300">YOUR UNIVERSE.</span>
          <span className="opening-headline-line block">YOUR ERA.</span>
        </h1>

        <p className="opening-subtitle mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-slate-300">
          Every great story begins with a decision. Start designing yours.
        </p>

        {/* Primary Glowing CTA */}
        <div className="opening-cta mt-10 flex flex-col sm:flex-row items-center gap-4">
          <motion.button
            type="button"
            onClick={handleLaunch}
            disabled={transitioning}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className="group relative inline-flex items-center gap-3 px-8 py-4 text-sm sm:text-base font-bold tracking-wide rounded-xl text-slate-950 bg-sky-300 hover:bg-sky-200 transition-colors whitespace-nowrap"
            style={{
              boxShadow:
                '0 0 32px rgba(56, 189, 248, 0.45), 0 10px 28px rgba(2, 6, 23, 0.5)',
            }}
          >
            <span>START YOUR JOURNEY</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </motion.button>
        </div>

        {/* Interactive 10-Universe Orbit Preview Bar */}
        <div className="opening-constellation mt-14 w-full max-w-3xl">
          <p className="text-xs text-slate-400 mb-3">
            10 Living Universes Ready to Explore — Select one to preview its world
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {UNIVERSE_LIST.map((u, idx) => {
              const selected = idx === focusedRealmIndex;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setFocusedRealmIndex(idx)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap"
                  style={{
                    backgroundColor: selected
                      ? 'rgba(56, 189, 248, 0.22)'
                      : 'rgba(255, 255, 255, 0.05)',
                    border: selected
                      ? '1px solid rgba(125, 211, 252, 0.65)'
                      : '1px solid rgba(148, 163, 184, 0.18)',
                    color: selected ? '#f8fafc' : '#cbd5e1',
                  }}
                >
                  {u.name}
                </button>
              );
            })}
          </div>

          <div
            className="mt-4 px-5 py-3.5 rounded-xl border border-slate-700/60 bg-slate-900/60 backdrop-blur-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center"
                style={{ background: activePreviewRealm.previewGradient }}
              >
                <Compass className="w-4 h-4 text-white" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {activePreviewRealm.name} · {activePreviewRealm.companions[0].name}
                </p>
                <p className="text-xs text-slate-300 truncate">
                  {activePreviewRealm.vocabulary.mechanicDescription}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLaunch}
              className="text-xs font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0"
            >
              Choose Universe →
            </button>
          </div>
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-5 flex items-center justify-between text-xs text-slate-400">
        <span>MY ERA Personal Life Studio</span>
        <span>Switch themes anytime without losing your progress</span>
      </footer>
    </div>
  );
};
