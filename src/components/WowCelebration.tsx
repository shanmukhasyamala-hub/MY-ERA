import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { useTheme } from '../hooks/useTheme';

const PARTICLE_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  x: ((i * 23) % 86) + 7,
  angle: (i / 20) * Math.PI * 2,
  radius: 110 + (i % 4) * 45,
  delay: (i % 6) * 0.055,
  rotate: (i % 2 === 0 ? 1 : -1) * (90 + ((i * 31) % 190)),
  drift: ((i % 5) - 2) * 28,
}));

const SCRAPBOOK_STICKERS = [
  { id: 's1', label: 'GREAT JOB', bg: '#fce7f3', border: '#db2777', text: '#831843', x: -190, y: -115, r: -14 },
  { id: 's2', label: 'DAISY ★', bg: '#fef3c7', border: '#d97706', text: '#78350f', x: 185, y: -105, r: 12 },
  { id: 's3', label: 'KEPT GOING', bg: '#dcfce7', border: '#16a34a', text: '#14532d', x: -200, y: 95, r: 10 },
  { id: 's4', label: 'COZY WIN', bg: '#ede9fe', border: '#7c3aed', text: '#4c1d95', x: 195, y: 100, r: -11 },
  { id: 's5', label: 'PAGE DONE', bg: '#ffedd5', border: '#ea580c', text: '#7c2d12', x: 0, y: -148, r: -4 },
];

export const WowCelebration: React.FC = () => {
  const { theme, wowTriggerKey, wowCustomTitle, wowCustomSubtitle } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [activeKey, setActiveKey] = useState(0);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const fireworksRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (wowTriggerKey === 0) return;
    setActiveKey(wowTriggerKey);
    const timer = window.setTimeout(() => {
      setActiveKey(0);
    }, 2700);
    return () => window.clearTimeout(timer);
  }, [wowTriggerKey]);

  // Signature GSAP timeline choreography per universe (strictly skipped on reduced motion)
  useEffect(() => {
    if (activeKey === 0 || prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      if (bannerRef.current) {
        if (theme.id === 'comic-heroes') {
          gsap.fromTo(
            bannerRef.current,
            { scale: 2.1, rotation: -12, opacity: 0 },
            { scale: 1, rotation: -2, opacity: 1, duration: 0.34, ease: 'back.out(2.2)' }
          );
        } else if (theme.id === 'cat-mouse-chase') {
          gsap.fromTo(
            bannerRef.current,
            { scaleY: 0.45, scaleX: 1.4, y: 40, opacity: 0 },
            { scaleY: 1, scaleX: 1, y: 0, opacity: 1, duration: 0.65, ease: 'elastic.out(1.2, 0.38)' }
          );
        } else if (theme.id === 'alpine-chalet') {
          gsap.fromTo(
            bannerRef.current,
            { scale: 1.35, rotation: -8, opacity: 0 },
            { scale: 1, rotation: 0, opacity: 1, duration: 0.32, ease: 'power3.out' }
          );
        } else {
          gsap.fromTo(
            bannerRef.current,
            { scale: 0.86, y: 18, opacity: 0 },
            { scale: 1, y: 0, opacity: 1, duration: 0.32, ease: 'power3.out' }
          );
        }
      }

      if (theme.id === 'retro-arcade' && fireworksRef.current) {
        const sparks = fireworksRef.current.querySelectorAll('.era-pixel-spark');
        sparks.forEach((el, idx) => {
          const angle = (idx / sparks.length) * Math.PI * 2;
          const dist = 95 + (idx % 3) * 55;
          gsap.fromTo(
            el,
            { x: 0, y: 0, scale: 0.6, opacity: 1 },
            {
              x: Math.cos(angle) * dist,
              y: Math.sin(angle) * dist,
              scale: 1.2,
              opacity: 0,
              duration: 1.15,
              delay: (idx % 4) * 0.06,
              ease: 'power2.out',
            }
          );
        });
      }
    });

    return () => ctx.revert();
  }, [activeKey, prefersReducedMotion, theme.id]);

  const title =
    wowCustomTitle ||
    (theme.id === 'retro-arcade'
      ? 'LEVEL UP!'
      : theme.id === 'comic-heroes'
        ? 'MISSION CLEAR! POW!'
        : theme.id === 'vinyl-shop'
          ? 'SIDE A COMPLETE'
          : theme.id === 'parisian-bakery'
            ? 'Order up!'
            : theme.id === 'alpine-chalet'
              ? 'SUMMIT STAMP EARNED'
              : theme.vocabulary.wowTitle);

  const subtitle = wowCustomSubtitle || theme.vocabulary.wowSubtitle;

  return (
    <AnimatePresence>
      {activeKey > 0 && (
        <motion.div
          key={activeKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.22 }}
          className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center overflow-hidden"
          aria-live="polite"
          role="status"
        >
          {/* 1. RETRO ARCADE: Pixel fireworks + coin shower */}
          {theme.id === 'retro-arcade' && !prefersReducedMotion && (
            <>
              <div ref={fireworksRef} className="absolute inset-0 flex items-center justify-center">
                {PARTICLE_SEEDS.map((s) => (
                  <span
                    key={`fw-${s.id}`}
                    className="era-pixel-spark absolute block w-3 h-3"
                    style={{
                      backgroundColor:
                        theme.ambient.particleColors[s.id % theme.ambient.particleColors.length],
                      boxShadow: '0 0 8px currentColor',
                    }}
                  />
                ))}
              </div>
              {PARTICLE_SEEDS.slice(0, 14).map((s) => (
                <motion.div
                  key={`coin-${s.id}`}
                  initial={{ y: '-48vh', x: `${s.x - 50}vw`, opacity: 0, rotateY: 0 }}
                  animate={{ y: '48vh', opacity: [0, 1, 1, 0], rotateY: 720 }}
                  transition={{ duration: 1.9, delay: s.delay, ease: 'easeIn' }}
                  className="absolute w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold"
                  style={{
                    backgroundColor: '#facc15',
                    border: '2px solid #92400e',
                    color: '#78350f',
                  }}
                >
                  $
                </motion.div>
              ))}
            </>
          )}

          {/* 2. SPACE ODYSSEY: Rocket launches across screen leaving glowing stardust trail */}
          {theme.id === 'space-odyssey' && !prefersReducedMotion && (
            <>
              {PARTICLE_SEEDS.slice(0, 14).map((s, idx) => (
                <motion.span
                  key={`dust-${s.id}`}
                  initial={{
                    x: `${-45 + idx * 6.5}vw`,
                    y: `${34 - idx * 5.2}vh`,
                    scale: 0,
                    opacity: 0,
                  }}
                  animate={{
                    scale: [0, 1.4, 0.2],
                    opacity: [0, 1, 0],
                  }}
                  transition={{ duration: 1.3, delay: 0.1 + idx * 0.065, ease: 'easeOut' }}
                  className="absolute w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: idx % 2 === 0 ? '#7dd3fc' : '#facc15',
                    boxShadow: '0 0 12px #38bdf8',
                  }}
                />
              ))}
              <motion.div
                initial={{ x: '-48vw', y: '38vh', rotate: -38, opacity: 0 }}
                animate={{ x: '56vw', y: '-44vh', rotate: -38, opacity: [0, 1, 1, 0] }}
                transition={{ duration: 1.55, ease: [0.16, 1, 0.3, 1] }}
                className="absolute"
              >
                <svg width="78" height="78" viewBox="0 0 64 64" aria-hidden="true">
                  <path
                    d="M32 6 C42 16 44 30 42 42 L22 42 C20 30 22 16 32 6 Z"
                    fill="#f8fafc"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                  />
                  <circle cx="32" cy="24" r="5" fill="#38bdf8" />
                  <path d="M22 34 L12 44 L22 42 Z" fill="#a78bfa" />
                  <path d="M42 34 L52 44 L42 42 Z" fill="#a78bfa" />
                  <path d="M25 42 L32 60 L39 42 Z" fill="#facc15" />
                </svg>
              </motion.div>
            </>
          )}

          {/* 3. PASTEL SCRAPBOOK: Collectible stickers burst out and snap onto the dashboard page */}
          {theme.id === 'pastel-scrapbook' && !prefersReducedMotion && (
            <>
              {SCRAPBOOK_STICKERS.map((st, idx) => (
                <motion.div
                  key={st.id}
                  initial={{ x: 0, y: 0, scale: 0.2, rotate: 0, opacity: 0 }}
                  animate={{
                    x: st.x,
                    y: st.y,
                    scale: [0.2, 1.14, 1],
                    rotate: st.r,
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: 2.2,
                    delay: idx * 0.07,
                    times: [0, 0.22, 0.78, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute px-3.5 py-2 text-xs font-extrabold tracking-wide shadow-md"
                  style={{
                    backgroundColor: st.bg,
                    border: `2px dashed ${st.border}`,
                    color: st.text,
                    borderRadius: '10px',
                  }}
                >
                  {st.label}
                </motion.div>
              ))}
            </>
          )}

          {/* 4. COMIC HEROES: Comic-panel "MISSION CLEAR! / POW!" starburst slam */}
          {theme.id === 'comic-heroes' && !prefersReducedMotion && (
            <motion.svg
              initial={{ scale: 0.25, rotate: -22, opacity: 0 }}
              animate={{ scale: [0.25, 1.22, 1.05], rotate: [-22, 6, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 2.1, times: [0, 0.25, 1], ease: [0.16, 1, 0.3, 1] }}
              width="380"
              height="260"
              viewBox="0 0 380 260"
              className="absolute"
              aria-hidden="true"
            >
              <polygon
                points="190,10 228,62 296,30 278,94 356,112 292,150 338,214 256,196 238,252 190,206 140,252 124,194 42,214 88,150 24,112 102,94 84,30 152,62"
                fill="#facc15"
                stroke="#0f172a"
                strokeWidth="7"
                strokeLinejoin="round"
              />
            </motion.svg>
          )}

          {/* 5. ENCHANTED STUDIO: Glowing paper lanterns floating upward into dusk sky */}
          {theme.id === 'enchanted-studio' && !prefersReducedMotion && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.4, 0] }}
                transition={{ duration: 2.4 }}
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(30,41,59,0.55) 0%, rgba(251,191,36,0.16) 100%)',
                }}
              />
              {PARTICLE_SEEDS.slice(0, 11).map((s) => (
                <motion.div
                  key={`lantern-${s.id}`}
                  initial={{ y: '56vh', x: `${s.x - 50}vw`, opacity: 0, scale: 0.72 }}
                  animate={{
                    y: '-56vh',
                    x: [`${s.x - 50}vw`, `${s.x - 47}vw`, `${s.x - 52}vw`],
                    opacity: [0, 0.96, 0.96, 0],
                    scale: 1,
                  }}
                  transition={{ duration: 2.35, delay: s.delay, ease: 'easeOut' }}
                  className="absolute w-8 h-10 rounded-md border flex items-end justify-center pb-1"
                  style={{
                    background: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 100%)',
                    borderColor: '#b45309',
                    boxShadow: '0 0 22px rgba(251, 191, 36, 0.78)',
                  }}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
                </motion.div>
              ))}
            </>
          )}

          {/* 6. GRAND ALPINE CHALET: Warm amber hearth spark burst + golden summit stamp */}
          {theme.id === 'alpine-chalet' && !prefersReducedMotion && (
            <>
              {PARTICLE_SEEDS.slice(0, 16).map((s) => (
                <motion.span
                  key={`spark-${s.id}`}
                  initial={{ x: 0, y: 40, scale: 0.4, opacity: 0 }}
                  animate={{
                    x: Math.cos(s.angle) * s.radius,
                    y: Math.sin(s.angle) * s.radius - 30,
                    scale: [0.4, 1.3, 0],
                    opacity: [0, 1, 0],
                  }}
                  transition={{ duration: 1.7, delay: s.delay, ease: 'easeOut' }}
                  className="absolute w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: s.id % 2 === 0 ? '#fbbf24' : '#f97316',
                    boxShadow: '0 0 12px #f59e0b',
                  }}
                />
              ))}
              <motion.div
                initial={{ scale: 1.8, rotate: -18, opacity: 0 }}
                animate={{ scale: 1, rotate: -8, opacity: [0, 0.95, 0] }}
                transition={{ duration: 2.2, times: [0, 0.25, 1] }}
                className="absolute -translate-y-24 translate-x-36 w-24 h-24 rounded-full border-4 border-dashed flex flex-col items-center justify-center text-[10px] font-extrabold tracking-widest"
                style={{
                  borderColor: '#fbbf24',
                  color: '#fbbf24',
                  backgroundColor: 'rgba(28, 34, 46, 0.85)',
                }}
              >
                <span>SUMMIT</span>
                <span>STAMP</span>
              </motion.div>
            </>
          )}

          {/* 7. VINYL RECORD SHOP: Spinning record flip with glowing SIDE A COMPLETE badge */}
          {theme.id === 'vinyl-shop' && !prefersReducedMotion && (
            <motion.div
              initial={{ rotateY: 0, rotate: 0, scale: 0.55, opacity: 0 }}
              animate={{
                rotateY: 180,
                rotate: 540,
                scale: [0.55, 1.08, 0.98],
                opacity: [0, 1, 1, 0],
              }}
              transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -translate-y-24 w-36 h-36 rounded-full flex items-center justify-center shadow-2xl"
              style={{
                background:
                  'repeating-radial-gradient(circle, #181310 0px, #181310 4px, #2b211b 5px, #181310 6px)',
                border: '2px solid #eab308',
                boxShadow: '0 0 28px rgba(234, 179, 8, 0.4)',
              }}
            >
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center text-[9px] font-extrabold text-center leading-tight px-1"
                style={{ backgroundColor: '#e86f33', color: '#1b1512' }}
              >
                SIDE A
              </div>
            </motion.div>
          )}

          {/* 8. STORYBOOK TREEHOUSE: Leaf confetti burst + Pip waving flag from balcony */}
          {theme.id === 'storybook-treehouse' && !prefersReducedMotion && (
            <>
              {PARTICLE_SEEDS.slice(0, 16).map((s) => (
                <motion.span
                  key={`leaf-${s.id}`}
                  initial={{ y: -30, x: 0, opacity: 0, rotate: 0 }}
                  animate={{
                    y: [-20, 185],
                    x: (s.x - 50) * 5.2,
                    opacity: [0, 1, 1, 0],
                    rotate: s.rotate,
                  }}
                  transition={{ duration: 2.0, delay: s.delay, ease: 'easeOut' }}
                  className="absolute block w-4 h-2.5"
                  style={{
                    backgroundColor:
                      s.id % 3 === 0 ? '#2f6f44' : s.id % 3 === 1 ? '#d18e1f' : '#65a30d',
                    borderRadius: '9999px 0 9999px 0',
                  }}
                />
              ))}
              {/* Pip waving scout flag from wooden treehouse balcony */}
              <motion.div
                initial={{ y: 40, opacity: 0, scale: 0.7 }}
                animate={{ y: -96, opacity: [0, 1, 1, 0], scale: 1 }}
                transition={{ duration: 2.25, times: [0, 0.2, 0.85, 1] }}
                className="absolute"
              >
                <svg width="110" height="86" viewBox="0 0 110 86" aria-hidden="true">
                  {/* Balcony timber */}
                  <rect x="12" y="58" width="86" height="18" rx="4" fill="#8b5a2b" stroke="#5c3a21" strokeWidth="2.5" />
                  <line x1="28" y1="58" x2="28" y2="76" stroke="#5c3a21" strokeWidth="2" />
                  <line x1="55" y1="58" x2="55" y2="76" stroke="#5c3a21" strokeWidth="2" />
                  <line x1="82" y1="58" x2="82" y2="76" stroke="#5c3a21" strokeWidth="2" />
                  {/* Pip the squirrel */}
                  <circle cx="48" cy="40" r="14" fill="#c26d2d" stroke="#5c3a21" strokeWidth="2" />
                  <circle cx="40" cy="28" r="5" fill="#c26d2d" stroke="#5c3a21" strokeWidth="2" />
                  <circle cx="56" cy="28" r="5" fill="#c26d2d" stroke="#5c3a21" strokeWidth="2" />
                  <circle cx="44" cy="39" r="2" fill="#1e293b" />
                  <circle cx="52" cy="39" r="2" fill="#1e293b" />
                  <path d="M44 45 Q48 49 52 45" fill="none" stroke="#5c3a21" strokeWidth="2" strokeLinecap="round" />
                  {/* Waving scout flag */}
                  <line x1="66" y1="58" x2="72" y2="14" stroke="#5c3a21" strokeWidth="3" strokeLinecap="round" />
                  <polygon points="72,14 102,23 70,33" fill="#2f6f44" stroke="#14532d" strokeWidth="1.5" />
                </svg>
              </motion.div>
            </>
          )}

          {/* 9. PARISIAN CORNER BAKERY: Tiny cafe bell ding ("Order up!") + warm sparkles + rising coffee steam */}
          {theme.id === 'parisian-bakery' && !prefersReducedMotion && (
            <>
              {[-44, 0, 44].map((offset, idx) => (
                <motion.svg
                  key={`steam-${idx}`}
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: -120, opacity: [0, 0.75, 0] }}
                  transition={{ duration: 2.1, delay: idx * 0.16, ease: 'easeOut' }}
                  width="32"
                  height="90"
                  viewBox="0 0 32 90"
                  className="absolute"
                  style={{ left: `calc(50% + ${offset}px)` }}
                  aria-hidden="true"
                >
                  <path
                    d="M16 84 C6 64, 26 48, 16 28 C8 14, 20 8, 16 2"
                    fill="none"
                    stroke="#d67d87"
                    strokeWidth="3"
                    strokeLinecap="round"
                    opacity="0.7"
                  />
                </motion.svg>
              ))}
              {PARTICLE_SEEDS.slice(0, 12).map((s) => (
                <motion.span
                  key={`crumb-${s.id}`}
                  initial={{ y: 0, x: 0, scale: 0, opacity: 0 }}
                  animate={{
                    y: -90 - (s.id % 4) * 28,
                    x: (s.x - 50) * 3.8,
                    scale: [0, 1.2, 0],
                    opacity: [0, 1, 0],
                  }}
                  transition={{ duration: 1.7, delay: s.delay }}
                  className="absolute w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: s.id % 2 === 0 ? '#f59e0b' : '#d67d87' }}
                />
              ))}
              <motion.div
                initial={{ rotate: -14, scale: 0.7, y: -64, opacity: 0 }}
                animate={{
                  rotate: [-14, 14, -10, 8, 0],
                  scale: 1,
                  y: -94,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 2.1 }}
                className="absolute"
              >
                <svg width="64" height="54" viewBox="0 0 64 54" aria-hidden="true">
                  <circle cx="32" cy="10" r="4.5" fill="#b45309" />
                  <path d="M12 42 C12 22, 52 22, 52 42 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
                  <rect x="8" y="42" width="48" height="6" rx="3" fill="#92400e" />
                </svg>
              </motion.div>
            </>
          )}

          {/* 10. THE CAT & MOUSE CHASE: Classic cartoon iris-out circle wipe + springy boing + raining cheese wedges */}
          {theme.id === 'cat-mouse-chase' && !prefersReducedMotion && (
            <>
              <motion.div
                initial={{ scale: 4.2, opacity: 0.9 }}
                animate={{ scale: [4.2, 1.05, 4.4], opacity: [0.75, 0.9, 0] }}
                transition={{ duration: 2.1, ease: 'easeInOut' }}
                className="absolute w-96 h-96 rounded-full"
                style={{
                  border: '26px solid #1e3a5f',
                  boxShadow: '0 0 0 9999px rgba(26, 43, 66, 0.35)',
                }}
              />
              {PARTICLE_SEEDS.slice(0, 14).map((s) => (
                <motion.svg
                  key={`cheese-${s.id}`}
                  initial={{ y: '-50vh', x: `${s.x - 50}vw`, rotate: -20, opacity: 0 }}
                  animate={{ y: '50vh', rotate: s.rotate, opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.95, delay: s.delay, ease: 'easeIn' }}
                  width="30"
                  height="26"
                  viewBox="0 0 30 26"
                  className="absolute"
                  aria-hidden="true"
                >
                  <polygon
                    points="2,22 15,3 28,22"
                    fill="#facc15"
                    stroke="#92400e"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="14" cy="16" r="2.2" fill="#92400e" opacity="0.6" />
                  <circle cx="20" cy="18.5" r="1.6" fill="#92400e" opacity="0.6" />
                </motion.svg>
              ))}
            </>
          )}

          {/* Central Thematic Celebration Banner */}
          <div
            ref={bannerRef}
            className="relative px-8 py-5 text-center max-w-md mx-4"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '2.5px solid var(--era-accent)',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: '0 22px 54px rgba(0, 0, 0, 0.34)',
            }}
          >
            <p
              className="text-xl sm:text-2xl font-bold era-display tracking-tight"
              style={{ color: 'var(--era-accent)' }}
            >
              {title}
            </p>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--era-text-secondary)' }}>
              {subtitle}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
