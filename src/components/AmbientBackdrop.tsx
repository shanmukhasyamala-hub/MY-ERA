import React, { Suspense, lazy, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTheme } from '../hooks/useTheme';
import type { UniverseId } from '../types';

const AmbientThreeLayer = lazy(() => import('./AmbientThreeLayer'));

const THREE_ENHANCED_UNIVERSES: UniverseId[] = [
  'space-odyssey',
  'enchanted-studio',
  'alpine-chalet',
  'retro-arcade',
];

interface ParticleSeed {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  colorIndex: number;
}

export const AmbientBackdrop: React.FC = () => {
  const { theme, ambient3dEnabled } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const showThreeLayer =
    ambient3dEnabled &&
    !prefersReducedMotion &&
    THREE_ENHANCED_UNIVERSES.includes(theme.id);

  const particles = useMemo<ParticleSeed[]>(() => {
    const count = Math.min(theme.ambient.density, 30);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: ((i * 37) % 96) + 2,
      y: ((i * 53) % 92) + 4,
      size: theme.ambient.type === 'scanlines-pixels' ? 5 + (i % 3) * 2 : 3 + (i % 5) * 1.4,
      duration: 6 + (i % 6) * 2.2,
      delay: (i % 7) * 0.6,
      colorIndex: i % theme.ambient.particleColors.length,
    }));
  }, [theme.ambient.density, theme.ambient.type, theme.ambient.particleColors.length]);

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      style={{ background: theme.palette.sceneBg }}
      aria-hidden="true"
    >
      {/* Progressive lazy-loaded Three.js spatial background (4 eligible themes only) */}
      {showThreeLayer && (
        <Suspense fallback={null}>
          <AmbientThreeLayer universeId={theme.id} />
        </Suspense>
      )}

      {/* 1. RETRO ARCADE — Dark CRT screen, neon perspective synthwave floor grid, scanlines */}
      {theme.id === 'retro-arcade' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 22% 18%, rgba(255, 77, 148, 0.22), transparent 44%), radial-gradient(circle at 80% 25%, rgba(86, 212, 255, 0.18), transparent 46%)',
            }}
          />
          {/* Perspective Neon Floor Grid */}
          <svg
            className="absolute bottom-0 left-0 right-0 w-full h-56 opacity-40"
            viewBox="0 0 1200 220"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="arcadeGridFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff4d94" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#56d4ff" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <line x1="0" y1="20" x2="1200" y2="20" stroke="#ff4d94" strokeWidth="1.5" />
            <line x1="0" y1="45" x2="1200" y2="45" stroke="#ff4d94" strokeWidth="1.2" opacity="0.8" />
            <line x1="0" y1="78" x2="1200" y2="78" stroke="#c084fc" strokeWidth="1.2" opacity="0.7" />
            <line x1="0" y1="120" x2="1200" y2="120" stroke="#56d4ff" strokeWidth="1.3" opacity="0.75" />
            <line x1="0" y1="170" x2="1200" y2="170" stroke="#56d4ff" strokeWidth="1.6" opacity="0.85" />
            {Array.from({ length: 15 }).map((_, idx) => {
              const xTop = 600 + (idx - 7) * 65;
              const xBot = 600 + (idx - 7) * 165;
              return (
                <line
                  key={idx}
                  x1={xTop}
                  y1={20}
                  x2={xBot}
                  y2={220}
                  stroke="url(#arcadeGridFade)"
                  strokeWidth="1.2"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 era-crt-scanlines opacity-65" />
        </>
      )}

      {/* 2. SPACE ODYSSEY — Deep cosmic nebula, constellation lines, shooting star */}
      {theme.id === 'space-odyssey' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 18% 18%, rgba(167, 139, 250, 0.24), transparent 46%), radial-gradient(ellipse at 82% 72%, rgba(56, 189, 248, 0.22), transparent 50%), radial-gradient(ellipse at 50% 50%, rgba(30, 58, 138, 0.24), transparent 60%)',
            }}
          />
          <svg
            className="absolute inset-0 w-full h-full opacity-25"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
          >
            <g stroke="#7dd3fc" strokeWidth="0.9" fill="none" opacity="0.65">
              <polyline points="1080,140 1160,185 1235,150 1310,210 1255,290" />
              <polyline points="110,220 190,260 250,210 315,275" />
              <polyline points="1140,640 1220,590 1300,630 1350,550" />
            </g>
            {[
              [1080, 140],
              [1160, 185],
              [1235, 150],
              [1310, 210],
              [1255, 290],
              [110, 220],
              [190, 260],
              [250, 210],
              [315, 275],
              [1140, 640],
              [1220, 590],
              [1300, 630],
              [1350, 550],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 3 : 2} fill="#e0f2fe" />
            ))}
          </svg>
          {!prefersReducedMotion && (
            <motion.div
              className="absolute h-0.5 w-36 rounded-full"
              style={{
                top: '16%',
                left: '-12%',
                background:
                  'linear-gradient(90deg, rgba(125,211,252,0), rgba(224,242,254,0.92))',
                transform: 'rotate(18deg)',
              }}
              animate={{ x: ['0vw', '128vw'], y: ['0vh', '36vh'], opacity: [0, 1, 0] }}
              transition={{ duration: 4.2, repeat: Infinity, repeatDelay: 6.5, ease: 'easeInOut' }}
            />
          )}
        </>
      )}

      {/* 3. PASTEL SCRAPBOOK — Grid-paper desk with taped Polaroids & washi tape accents */}
      {theme.id === 'pastel-scrapbook' && (
        <>
          <div className="absolute inset-0 era-scrapbook-grid opacity-90" />
          {/* Decorative Left & Right Taped Polaroid Silhouettes */}
          <div
            className="hidden lg:block absolute top-28 -left-6 w-32 h-36 bg-white p-2 pb-7 shadow-md -rotate-6 opacity-80"
            style={{ border: '1px solid #e5d3c5' }}
          >
            <div className="w-full h-full bg-[#f8e1e8]" />
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-3.5 bg-[#b8dfd0]/85 rotate-3" />
          </div>
          <div
            className="hidden lg:block absolute bottom-24 left-4 w-28 h-32 bg-white p-2 pb-6 shadow-md rotate-6 opacity-80"
            style={{ border: '1px solid #e5d3c5' }}
          >
            <div className="w-full h-full bg-[#f7e8cc]" />
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-3.5 bg-[#f3b6c6]/85 -rotate-6" />
          </div>
          <div
            className="hidden lg:block absolute top-36 -right-4 w-32 h-36 bg-white p-2 pb-7 shadow-md rotate-6 opacity-80"
            style={{ border: '1px solid #e5d3c5' }}
          >
            <div className="w-full h-full bg-[#e4e0f5]" />
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-3.5 bg-[#f7d99c]/90 -rotate-3" />
          </div>
        </>
      )}

      {/* 4. COMIC HEROES — Dramatic twilight skyline, sunburst rays, halftone dots */}
      {theme.id === 'comic-heroes' && (
        <>
          {/* Sunburst comic rays */}
          <div
            className="absolute inset-0 opacity-25"
            style={{
              background:
                'repeating-conic-gradient(from 0deg at 50% 62%, rgba(245, 183, 0, 0.28) 0deg 8deg, transparent 8deg 20deg)',
            }}
          />
          <div className="absolute inset-0 era-halftone-overlay opacity-55" />
          {/* Multi-layered Twilight City Skyline with lit windows */}
          <svg
            className="absolute bottom-0 left-0 right-0 w-full h-64 opacity-85"
            viewBox="0 0 1440 260"
            preserveAspectRatio="none"
          >
            {/* Distant skyline */}
            <path
              d="M0,260 L0,130 L65,130 L65,85 L120,85 L120,145 L180,145 L180,50 L245,50 L245,120 L330,120 L330,70 L410,70 L410,150 L500,150 L500,90 L580,90 L580,140 L680,140 L680,60 L770,60 L770,130 L880,130 L880,75 L965,75 L965,140 L1060,140 L1060,45 L1145,45 L1145,115 L1235,115 L1235,68 L1325,68 L1325,125 L1440,125 L1440,260 Z"
              fill="#1b264a"
            />
            {/* Foreground hero skyscrapers */}
            <path
              d="M0,260 L0,165 L90,165 L90,115 L155,115 L155,180 L250,180 L250,130 L320,130 L320,190 L440,190 L440,145 L530,145 L530,200 L920,200 L920,135 L1010,135 L1010,185 L1120,185 L1120,105 L1205,105 L1205,175 L1310,175 L1310,95 L1390,95 L1390,160 L1440,160 L1440,260 Z"
              fill="#0e162e"
              stroke="#070c1a"
              strokeWidth="2"
            />
            {/* Warm glowing skyscraper windows */}
            {[
              [22, 182],
              [42, 182],
              [22, 204],
              [106, 134],
              [126, 134],
              [106, 156],
              [268, 152],
              [288, 152],
              [942, 154],
              [964, 154],
              [1142, 126],
              [1164, 126],
              [1142, 148],
              [1332, 118],
              [1356, 118],
              [1332, 142],
            ].map(([x, y], idx) => (
              <rect
                key={idx}
                x={x}
                y={y}
                width="12"
                height="10"
                rx="1"
                fill={idx % 3 === 0 ? '#f5b700' : '#fcd34d'}
                opacity="0.72"
              />
            ))}
          </svg>
        </>
      )}

      {/* 5. ENCHANTED STUDIO — Sunlit painted sky, drifting clouds, floating windmill island, meadow */}
      {theme.id === 'enchanted-studio' && (
        <>
          {/* Sunlit glow upper right */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 82% 8%, rgba(255, 245, 200, 0.72), transparent 44%), radial-gradient(circle at 18% 20%, rgba(255, 255, 255, 0.4), transparent 36%)',
            }}
          />
          {/* Floating Windmill Island & Drifting Clouds */}
          <svg
            className="absolute inset-0 w-full h-full opacity-75"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Fluffy Watercolor Clouds */}
            <g fill="#ffffff" opacity="0.65">
              <ellipse cx="140" cy="240" rx="135" ry="52" />
              <ellipse cx="220" cy="215" rx="95" ry="44" />
              <ellipse cx="1290" cy="195" rx="150" ry="56" />
              <ellipse cx="1180" cy="225" rx="95" ry="40" />
            </g>
            {/* Floating Grassy Windmill Island (Left horizon) */}
            <g transform="translate(55, 450)">
              <path
                d="M15,72 C55,48 145,48 188,72 C175,112 135,148 102,158 C65,146 28,112 15,72 Z"
                fill="#7f6a56"
              />
              <ellipse cx="102" cy="70" rx="90" ry="20" fill="#6f9e55" />
              {/* Tiny Windmill */}
              <polygon points="88,65 95,24 112,24 119,65" fill="#f5ead4" stroke="#6c523c" strokeWidth="1.5" />
              <polygon points="90,24 103.5,8 117,24" fill="#a85c42" />
              <g stroke="#5e432c" strokeWidth="2.4" strokeLinecap="round">
                <line x1="80" y1="14" x2="126" y2="54" />
                <line x1="126" y1="14" x2="80" y2="54" />
              </g>
              {/* Tiny Waterfall */}
              <path d="M135,84 Q142,135 138,195" stroke="#bae6fd" strokeWidth="6" opacity="0.6" fill="none" />
            </g>
            {/* Rolling Sunlit Meadow Bottom */}
            <path
              d="M0,740 Q340,680 720,735 T1440,715 L1440,900 L0,900 Z"
              fill="#6a9551"
              opacity="0.72"
            />
            <path
              d="M0,800 Q420,755 860,795 T1440,770 L1440,900 L0,900 Z"
              fill="#4d783d"
              opacity="0.82"
            />
          </svg>
        </>
      )}

      {/* 6. GRAND ALPINE CHALET — Snow-capped Alpine mountains + cozy amber fireplace glow */}
      {theme.id === 'alpine-chalet' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 86% 78%, rgba(235, 145, 52, 0.34), transparent 42%), radial-gradient(circle at 18% 18%, rgba(139, 167, 204, 0.24), transparent 48%)',
            }}
          />
          <svg
            className="absolute inset-0 w-full h-full opacity-60"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Twilight Snow-Capped Mountain Peaks */}
            <polygon points="0,780 230,360 470,780" fill="#233045" />
            <polygon points="230,360 185,442 232,425 276,445" fill="#dce6f2" opacity="0.65" />
            <polygon points="260,780 560,295 860,780" fill="#1a2436" />
            <polygon points="560,295 505,392 562,370 618,395" fill="#e5edf7" opacity="0.6" />
            <polygon points="740,780 1040,390 1340,780" fill="#202a3c" />
            {/* Timber Chalet Roof Beams */}
            <line x1="0" y1="0" x2="480" y2="220" stroke="#18120e" strokeWidth="26" opacity="0.65" />
            <line x1="1440" y1="0" x2="960" y2="220" stroke="#18120e" strokeWidth="26" opacity="0.65" />
            {/* Cozy Hearth Glow on Right */}
            <circle cx="1290" cy="690" r="140" fill="#e39a46" opacity="0.18" />
          </svg>
        </>
      )}

      {/* 7. VINYL RECORD SHOP — Warm tungsten hanging bulbs & wooden LP crate silhouettes */}
      {theme.id === 'vinyl-shop' && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 22% 10%, rgba(255, 184, 77, 0.26), transparent 34%), radial-gradient(circle at 52% 8%, rgba(232, 111, 51, 0.22), transparent 32%), radial-gradient(circle at 80% 10%, rgba(255, 184, 77, 0.24), transparent 34%)',
            }}
          />
          <svg
            className="absolute inset-0 w-full h-full opacity-55"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Hanging Edison Bulb Cords & Warm Shades */}
            {[310, 720, 1130].map((x, idx) => (
              <g key={idx}>
                <line x1={x} y1="0" x2={x} y2={idx === 1 ? 105 : 85} stroke="#0f0a08" strokeWidth="3" />
                <path
                  d={`M${x - 32},${idx === 1 ? 120 : 100} Q${x},${idx === 1 ? 94 : 74} ${x + 32},${idx === 1 ? 120 : 100} Z`}
                  fill="#1a110d"
                  stroke="#5e3a24"
                  strokeWidth="1.5"
                />
                <circle cx={x} cy={idx === 1 ? 125 : 105} r="9" fill="#fde68a" opacity="0.85" />
              </g>
            ))}
            {/* Wooden Record Shelf Bottom Framing */}
            <rect x="0" y="790" width="1440" height="110" fill="#2c1910" opacity="0.72" />
            <line x1="0" y1="790" x2="1440" y2="790" stroke="#7c4a2b" strokeWidth="3" />
          </svg>
        </>
      )}

      {/* 8. STORYBOOK TREEHOUSE — Sunny woodland canopy, treehouse branches, green meadow */}
      {theme.id === 'storybook-treehouse' && (
        <>
          <svg
            className="absolute inset-0 w-full h-full opacity-80"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Soft clouds */}
            <g fill="#ffffff" opacity="0.72">
              <ellipse cx="220" cy="210" rx="120" ry="38" />
              <ellipse cx="1220" cy="230" rx="140" ry="44" />
            </g>
            {/* Overhead Woodland Canopy Branches */}
            <g fill="#5b8e42" opacity="0.82">
              <circle cx="110" cy="60" r="145" />
              <circle cx="310" cy="40" r="120" />
              <circle cx="1130" cy="45" r="125" />
              <circle cx="1330" cy="70" r="150" />
            </g>
            <g fill="#7bb054" opacity="0.75">
              <circle cx="190" cy="85" r="95" />
              <circle cx="1235" cy="95" r="105" />
            </g>
            {/* Left & Right Tree Trunks */}
            <rect x="0" y="180" width="52" height="720" fill="#7a4e2c" opacity="0.72" />
            <rect x="1388" y="180" width="52" height="720" fill="#7a4e2c" opacity="0.72" />
            {/* Rolling Sunny Forest Floor */}
            <path
              d="M0,765 Q360,705 720,755 T1440,730 L1440,900 L0,900 Z"
              fill="#76a64e"
            />
            <path
              d="M0,815 Q420,780 900,820 T1440,795 L1440,900 L0,900 Z"
              fill="#5a8839"
            />
          </svg>
        </>
      )}

      {/* 9. PARISIAN CORNER BAKERY — Striped rose & cream café awning, warm sunlit patisserie */}
      {theme.id === 'parisian-bakery' && (
        <>
          {/* Draped Striped Café Awning along top */}
          <div className="absolute top-0 left-0 right-0 h-5 era-bakery-awning opacity-95 shadow-sm" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 84% 16%, rgba(255, 224, 178, 0.55), transparent 46%), radial-gradient(circle at 12% 78%, rgba(214, 131, 141, 0.16), transparent 42%)',
            }}
          />
          <svg
            className="absolute bottom-0 left-0 right-0 w-full h-40 opacity-25"
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
          >
            <path d="M0,120 Q360,92 720,118 T1440,104 L1440,160 L0,160 Z" fill="#c98e7b" />
          </svg>
        </>
      )}

      {/* 10. THE CAT & MOUSE CHASE — Vintage floral wallpaper, wooden baseboard & mouse hole */}
      {theme.id === 'cat-mouse-chase' && (
        <>
          <div className="absolute inset-0 era-vintage-wallpaper opacity-95" />
          {/* Wooden Baseboard & Plank Floor */}
          <div
            className="absolute bottom-0 left-0 right-0 h-20 border-t-4"
            style={{
              background: 'linear-gradient(180deg, #b8824c 0%, #996534 100%)',
              borderColor: '#6d4522',
            }}
          >
            {/* Classic Arched Mouse Hole with Welcome Mat */}
            <div
              className="absolute bottom-0 left-10 w-16 h-14 rounded-t-full border-t-2 border-x-2"
              style={{ backgroundColor: '#1f1510', borderColor: '#5c381a' }}
            />
            <div
              className="hidden sm:block absolute bottom-1 left-28 w-5 h-7 rounded-t-full"
              style={{
                background: 'radial-gradient(circle, #fde047 20%, rgba(250,204,21,0.15) 75%)',
              }}
            />
          </div>
        </>
      )}

      {/* Ambient animated particles */}
      {!prefersReducedMotion &&
        particles.map((p) => {
          const color = theme.ambient.particleColors[p.colorIndex];
          const isPixel = theme.ambient.type === 'scanlines-pixels';
          const isFalling =
            theme.ambient.type === 'alpine-snow' || theme.ambient.type === 'forest-leaves';
          return (
            <motion.span
              key={`${theme.id}-${p.id}`}
              className="absolute block"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: color,
                borderRadius: isPixel ? '1px' : '9999px',
                opacity: theme.palette.isDark ? 0.45 : 0.35,
              }}
              animate={
                isFalling
                  ? {
                      y: [-20, 45],
                      x: [-8, 10, -6],
                      opacity: [0.1, 0.52, 0.1],
                    }
                  : {
                      y: [0, -16, 0],
                      opacity: [0.18, 0.56, 0.18],
                    }
              }
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          );
        })}
    </div>
  );
};
