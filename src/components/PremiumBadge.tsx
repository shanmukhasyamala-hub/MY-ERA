import React, { useId } from 'react';
import type { UniverseId } from '../types';

export interface PremiumBadgeMeta {
  universeId: UniverseId;
  title: string;
  universeLabel: string;
  finish: string;
}

export const OFFICIAL_ENAMEL_BADGES: PremiumBadgeMeta[] = [
  {
    universeId: 'pastel-scrapbook',
    title: 'FIRST MILESTONE',
    universeLabel: 'Pastel Scrapbook',
    finish: 'Pastel Floral Gold',
  },
  {
    universeId: 'retro-arcade',
    title: 'QUEST UNLOCKED',
    universeLabel: 'Retro Arcade',
    finish: 'Neon Pixel Enamel',
  },
  {
    universeId: 'space-odyssey',
    title: 'STELLAR HORIZON',
    universeLabel: 'Space Odyssey',
    finish: 'Cosmic Gold Orbit',
  },
  {
    universeId: 'enchanted-studio',
    title: 'CREATIVE HAVEN',
    universeLabel: 'Enchanted Studio',
    finish: 'Botanical Brass',
  },
  {
    universeId: 'comic-heroes',
    title: 'HEROIC GOAL',
    universeLabel: 'Comic Heroes',
    finish: 'Starburst Enamel',
  },
  {
    universeId: 'storybook-treehouse',
    title: 'GROW DAILY',
    universeLabel: 'Storybook Treehouse',
    finish: 'Carved Acorn Bronze',
  },
  {
    universeId: 'vinyl-shop',
    title: 'PLATINUM GOAL',
    universeLabel: 'Vinyl Record Shop',
    finish: 'Gold Record Disc',
  },
  {
    universeId: 'parisian-bakery',
    title: 'GRAND REVE',
    universeLabel: 'Parisian Corner Bakery',
    finish: 'Scalloped Rose-Gold',
  },
  {
    universeId: 'alpine-chalet',
    title: 'PEAK ASCENT',
    universeLabel: 'Grand Alpine Chalet',
    finish: 'Alpine Compass Bronze',
  },
  {
    universeId: 'cat-mouse-chase',
    title: 'CHASE THE DREAM',
    universeLabel: 'The Cat & Mouse Chase',
    finish: 'Cartoon Cheese Gold',
  },
];

export interface PremiumBadgeProps {
  universeId: UniverseId;
  size?: number;
  className?: string;
}

/**
 * Multi-layered collectible enamel achievement badges matching the official
 * MY ERA reference sheet across all 10 universes. Pure inline SVG + unique IDs
 * so multiple badges render crisply and export cleanly to PDF via html2canvas.
 */
export const PremiumBadge: React.FC<PremiumBadgeProps> = ({
  universeId,
  size = 112,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');

  // 1. PASTEL SCRAPBOOK — 'FIRST MILESTONE' (Pastel floral gold)
  if (universeId === 'pastel-scrapbook') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(102, 74, 52, 0.24))' }}
        aria-label="FIRST MILESTONE enamel badge"
      >
        <defs>
          <linearGradient id={`g-rim-${uid}`} x1="12" y1="12" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8E2A6" />
            <stop offset="45%" stopColor="#D8AD5C" />
            <stop offset="78%" stopColor="#F5DDA0" />
            <stop offset="100%" stopColor="#B8893D" />
          </linearGradient>
          <radialGradient id={`g-bg-${uid}`} cx="42%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFBF4" />
            <stop offset="68%" stopColor="#F8E4E5" />
            <stop offset="100%" stopColor="#ECC9CD" />
          </radialGradient>
          <path id={`t-top-${uid}`} d="M 28,70 A 42,42 0 1,1 112,70" />
          <path id={`t-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        {/* Outer white sticker contour */}
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        {/* Metallic gold bevel rim */}
        <circle cx="70" cy="70" r="61" fill={`url(#g-rim-${uid})`} stroke="#9E7430" strokeWidth="1.5" />
        <circle cx="70" cy="70" r="55" fill={`url(#g-bg-${uid})`} stroke="#C79C4D" strokeWidth="1.2" />
        <circle cx="70" cy="70" r="49" fill="none" stroke="#DFB970" strokeWidth="0.9" strokeDasharray="3 2.5" />

        {/* Pastel botanical laurel sprigs left & right */}
        <g fill="#9BB389" stroke="#6B8259" strokeWidth="0.8">
          <ellipse cx="33" cy="60" rx="5.5" ry="2.6" transform="rotate(-35 33 60)" />
          <ellipse cx="30" cy="72" rx="5.5" ry="2.6" transform="rotate(-5 30 72)" />
          <ellipse cx="34" cy="84" rx="5.5" ry="2.6" transform="rotate(28 34 84)" />
          <ellipse cx="107" cy="60" rx="5.5" ry="2.6" transform="rotate(35 107 60)" />
          <ellipse cx="110" cy="72" rx="5.5" ry="2.6" transform="rotate(5 110 72)" />
          <ellipse cx="106" cy="84" rx="5.5" ry="2.6" transform="rotate(-28 106 84)" />
        </g>

        {/* Center White Daisy */}
        <g transform="translate(70, 70)">
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-17"
              rx="6"
              ry="13"
              transform={`rotate(${deg})`}
              fill="#FFFFFF"
              stroke="#D5C4B4"
              strokeWidth="1.1"
            />
          ))}
          <circle cx="0" cy="0" r="10.5" fill="#F2BE54" stroke="#B6842D" strokeWidth="1.4" />
          <circle cx="-3" cy="-3" r="2.6" fill="#FFF0B8" opacity="0.7" />
        </g>

        {/* Metallic Shine Highlight */}
        <path d="M 32 34 A 52 52 0 0 1 92 24" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />

        {/* Curved Enamel Lettering */}
        <text fill="#7E5B24" fontSize="10.5" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="2">
          <textPath href={`#t-top-${uid}`} startOffset="50%" textAnchor="middle">
            FIRST
          </textPath>
        </text>
        <text fill="#7E5B24" fontSize="9.8" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="1.5">
          <textPath href={`#t-bot-${uid}`} startOffset="50%" textAnchor="middle">
            MILESTONE
          </textPath>
        </text>
      </svg>
    );
  }

  // 2. RETRO ARCADE — 'QUEST UNLOCKED' (Neon pixel hexagon)
  if (universeId === 'retro-arcade') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 14px rgba(56, 189, 248, 0.35))' }}
        aria-label="QUEST UNLOCKED enamel badge"
      >
        <defs>
          <linearGradient id={`arc-rim-${uid}`} x1="16" y1="10" x2="124" y2="130" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient id={`arc-bg-${uid}`} x1="70" y1="16" x2="70" y2="124" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#261B4D" />
            <stop offset="100%" stopColor="#121833" />
          </linearGradient>
        </defs>
        {/* Outer white die-cut hexagonal rim */}
        <polygon points="70,4 128,37 128,103 70,136 12,103 12,37" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
        {/* Neon gradient bevel */}
        <polygon points="70,10 122,40 122,100 70,130 18,100 18,40" fill={`url(#arc-rim-${uid})`} stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
        {/* Dark arcade enamel body */}
        <polygon points="70,17 115,43 115,97 70,123 25,97 25,43" fill={`url(#arc-bg-${uid})`} stroke="#67E8F9" strokeWidth="1.4" strokeLinejoin="round" />

        {/* Pixel Grid Sparkles */}
        <rect x="38" y="46" width="4" height="4" fill="#38BDF8" />
        <rect x="98" y="48" width="4" height="4" fill="#F472B6" />
        <rect x="44" y="62" width="3" height="3" fill="#4ADE80" />
        <rect x="92" y="60" width="3" height="3" fill="#FACC15" />

        {/* 8-bit Pixel Gold Star */}
        <g transform="translate(52, 26)">
          <rect x="14" y="0" width="8" height="8" fill="#FDE047" />
          <rect x="10" y="8" width="16" height="8" fill="#FACC15" />
          <rect x="2" y="14" width="32" height="8" fill="#FACC15" />
          <rect x="6" y="22" width="24" height="6" fill="#EAB308" />
          <rect x="6" y="28" width="8" height="6" fill="#CA8A04" />
          <rect x="22" y="28" width="8" height="6" fill="#CA8A04" />
          <rect x="14" y="10" width="4" height="4" fill="#FEF9C3" />
        </g>

        {/* Crisp Arcade Typography */}
        <text x="70" y="82" textAnchor="middle" fill="#FDE047" fontSize="14" fontWeight="900" fontFamily="monospace" letterSpacing="1.2">
          QUEST
        </text>
        <text x="70" y="96" textAnchor="middle" fill="#67E8F9" fontSize="10.5" fontWeight="900" fontFamily="monospace" letterSpacing="1">
          UNLOCKED
        </text>
        <rect x="44" y="104" width="52" height="4" rx="2" fill="#EC4899" />
      </svg>
    );
  }

  // 3. SPACE ODYSSEY — 'STELLAR HORIZON' (Cosmic navy + golden Saturn orbit)
  if (universeId === 'space-odyssey') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.45))' }}
        aria-label="STELLAR HORIZON enamel badge"
      >
        <defs>
          <linearGradient id={`sp-rim-${uid}`} x1="12" y1="12" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5E2B3" />
            <stop offset="50%" stopColor="#C89E4F" />
            <stop offset="100%" stopColor="#8E692A" />
          </linearGradient>
          <radialGradient id={`sp-bg-${uid}`} cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#263E6E" />
            <stop offset="70%" stopColor="#122140" />
            <stop offset="100%" stopColor="#0A1328" />
          </radialGradient>
          <radialGradient id={`sp-planet-${uid}`} cx="35%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FCE7B2" />
            <stop offset="58%" stopColor="#CFA45A" />
            <stop offset="100%" stopColor="#7C5925" />
          </radialGradient>
          <path id={`sp-top-${uid}`} d="M 27,70 A 43,43 0 1,1 113,70" />
          <path id={`sp-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        <circle cx="70" cy="70" r="61" fill={`url(#sp-rim-${uid})`} stroke="#5C4219" strokeWidth="1.6" />
        <circle cx="70" cy="70" r="55" fill={`url(#sp-bg-${uid})`} stroke="#E8C983" strokeWidth="1.2" />

        {/* Subtle Starfield */}
        <circle cx="38" cy="54" r="1.6" fill="#FFF7D6" />
        <circle cx="102" cy="52" r="1.8" fill="#FFF7D6" />
        <circle cx="44" cy="92" r="1.4" fill="#A5B4FC" />
        <circle cx="96" cy="90" r="1.5" fill="#FDE68A" />
        <path d="M98 43 L99.5 46 L102.5 47.5 L99.5 49 L98 52 L96.5 49 L93.5 47.5 L96.5 46 Z" fill="#FDE68A" />

        {/* Golden Ringed Saturn Planet */}
        <ellipse
          cx="70"
          cy="71"
          rx="36"
          ry="10"
          transform="rotate(-18 70 71)"
          stroke="#F2D492"
          strokeWidth="4.2"
          fill="none"
        />
        <circle cx="70" cy="70" r="19" fill={`url(#sp-planet-${uid})`} stroke="#6B4C1D" strokeWidth="1.2" />
        <path
          d="M 38,81 A 36,10 -18 0,0 104,60"
          stroke="#FCE7B2"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />

        <text fill="#F7E0A3" fontSize="9.8" fontWeight="800" fontFamily="sans-serif" letterSpacing="2">
          <textPath href={`#sp-top-${uid}`} startOffset="50%" textAnchor="middle">
            STELLAR
          </textPath>
        </text>
        <text fill="#F7E0A3" fontSize="9.6" fontWeight="800" fontFamily="sans-serif" letterSpacing="1.8">
          <textPath href={`#sp-bot-${uid}`} startOffset="50%" textAnchor="middle">
            HORIZON
          </textPath>
        </text>
      </svg>
    );
  }

  // 4. ENCHANTED STUDIO — 'CREATIVE HAVEN' (Antique botanical brass)
  if (universeId === 'enchanted-studio') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(62, 42, 18, 0.34))' }}
        aria-label="CREATIVE HAVEN enamel badge"
      >
        <defs>
          <linearGradient id={`en-rim-${uid}`} x1="15" y1="10" x2="125" y2="130" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D7BC7B" />
            <stop offset="45%" stopColor="#8F7740" />
            <stop offset="78%" stopColor="#BFA364" />
            <stop offset="100%" stopColor="#5C4A22" />
          </linearGradient>
          <radialGradient id={`en-bg-${uid}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#7C7744" />
            <stop offset="65%" stopColor="#55522B" />
            <stop offset="100%" stopColor="#38371B" />
          </radialGradient>
          <path id={`en-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        <circle cx="70" cy="70" r="61" fill={`url(#en-rim-${uid})`} stroke="#4A3B1B" strokeWidth="1.6" />
        <circle cx="70" cy="70" r="54" fill={`url(#en-bg-${uid})`} stroke="#D5BC7F" strokeWidth="1.3" />
        <circle cx="70" cy="70" r="47" fill="none" stroke="#CBB072" strokeWidth="0.9" strokeDasharray="4 2" />

        {/* Embossed Botanical Sprig Centerpiece */}
        <g stroke="#E3CC90" strokeWidth="2.2" fill="#A69754" strokeLinecap="round">
          <path d="M70 96 Q70 62 70 30" fill="none" />
          <path d="M70 84 Q48 74 42 54" fill="none" />
          <path d="M70 84 Q92 74 98 54" fill="none" />
          <ellipse cx="70" cy="36" rx="5.5" ry="10" />
          <ellipse cx="56" cy="48" rx="9" ry="4.5" transform="rotate(-35 56 48)" />
          <ellipse cx="84" cy="48" rx="9" ry="4.5" transform="rotate(35 84 48)" />
          <ellipse cx="47" cy="64" rx="9" ry="4.5" transform="rotate(-24 47 64)" />
          <ellipse cx="93" cy="64" rx="9" ry="4.5" transform="rotate(24 93 64)" />
          <ellipse cx="54" cy="80" rx="8" ry="4" transform="rotate(-18 54 80)" />
          <ellipse cx="86" cy="80" rx="8" ry="4" transform="rotate(18 86 80)" />
        </g>

        <text fill="#F2DFA6" fontSize="9.2" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="1.4">
          <textPath href={`#en-bot-${uid}`} startOffset="50%" textAnchor="middle">
            CREATIVE HAVEN
          </textPath>
        </text>
      </svg>
    );
  }

  // 5. COMIC HEROES — 'HEROIC GOAL' (Comic starburst enamel + crimson ribbon)
  if (universeId === 'comic-heroes') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(20, 20, 20, 0.34))' }}
        aria-label="HEROIC GOAL enamel badge"
      >
        <defs>
          <linearGradient id={`cm-gold-${uid}`} x1="20" y1="15" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF08A" />
            <stop offset="50%" stopColor="#EAB308" />
            <stop offset="100%" stopColor="#A16207" />
          </linearGradient>
          <linearGradient id={`cm-red-${uid}`} x1="70" y1="20" x2="70" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>
        </defs>
        {/* Die-cut white backing */}
        <circle cx="70" cy="70" r="64" fill="#FFFFFF" />
        {/* Metallic Gold Shield Ring */}
        <circle cx="70" cy="70" r="57" fill={`url(#cm-gold-${uid})`} stroke="#1C1917" strokeWidth="2.4" />
        <circle cx="70" cy="70" r="48" fill={`url(#cm-red-${uid})`} stroke="#1C1917" strokeWidth="2" />

        {/* Faceted Heroic 5-Point Star */}
        <polygon
          points="70,12 83,47 120,48 91,70 101,105 70,84 39,105 49,70 20,48 57,47"
          fill={`url(#cm-gold-${uid})`}
          stroke="#1C1917"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon points="70,12 70,64 83,47" fill="#FEF08A" opacity="0.6" />
        <polygon points="70,64 120,48 91,70" fill="#CA8A04" opacity="0.45" />

        {/* Curved Crimson Ribbon Banner */}
        <path
          d="M 16,89 Q 70,118 124,89 L 118,108 Q 70,136 22,108 Z"
          fill="#B91C1C"
          stroke="#1C1917"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <text x="70" y="114" textAnchor="middle" fill="#FEF08A" fontSize="11.5" fontWeight="900" fontFamily="sans-serif" letterSpacing="1.2">
          HEROIC GOAL
        </text>
      </svg>
    );
  }

  // 6. STORYBOOK TREEHOUSE — 'GROW DAILY' (Carved antique bronze acorn)
  if (universeId === 'storybook-treehouse') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(72, 48, 24, 0.34))' }}
        aria-label="GROW DAILY enamel badge"
      >
        <defs>
          <linearGradient id={`st-rim-${uid}`} x1="12" y1="12" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DFBA7E" />
            <stop offset="48%" stopColor="#9A6D3A" />
            <stop offset="100%" stopColor="#5D3D1C" />
          </linearGradient>
          <radialGradient id={`st-bg-${uid}`} cx="42%" cy="34%" r="65%">
            <stop offset="0%" stopColor="#AD7E49" />
            <stop offset="68%" stopColor="#7A5229" />
            <stop offset="100%" stopColor="#523518" />
          </radialGradient>
          <path id={`st-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        <circle cx="70" cy="70" r="61" fill={`url(#st-rim-${uid})`} stroke="#452B11" strokeWidth="1.6" />
        <circle cx="70" cy="70" r="54" fill={`url(#st-bg-${uid})`} stroke="#DFBD84" strokeWidth="1.3" />

        {/* Carved Oak Leaf Backdrop */}
        <path
          d="M42 74 C34 52 50 32 70 30 C90 32 106 52 98 74 C92 84 82 88 70 90 C58 88 48 84 42 74 Z"
          fill="#8E6234"
          stroke="#DFBE84"
          strokeWidth="1.2"
          opacity="0.7"
        />

        {/* Sculpted Acorn Centerpiece */}
        <g transform="translate(70, 62)">
          <path d="M0 -28 C4 -34 10 -34 12 -30" stroke="#E8C991" strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Acorn cap */}
          <path
            d="M-21 -12 C-21 -24 21 -24 21 -12 L18 -4 L-18 -4 Z"
            fill="#6A4420"
            stroke="#EAD09A"
            strokeWidth="1.5"
          />
          <line x1="-14" y1="-15" x2="14" y2="-15" stroke="#C49A62" strokeWidth="1" />
          <line x1="-17" y1="-9" x2="17" y2="-9" stroke="#C49A62" strokeWidth="1" />
          {/* Acorn nut */}
          <path
            d="M-16 -4 C-16 14 -7 24 0 27 C7 24 16 14 16 -4 Z"
            fill="#C79658"
            stroke="#4B2F13"
            strokeWidth="1.4"
          />
          <ellipse cx="-6" cy="6" rx="3.5" ry="7" fill="#F2D7A4" opacity="0.5" />
        </g>

        <text fill="#F7E3B5" fontSize="10.5" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="2">
          <textPath href={`#st-bot-${uid}`} startOffset="50%" textAnchor="middle">
            GROW DAILY
          </textPath>
        </text>
      </svg>
    );
  }

  // 7. VINYL RECORD SHOP — 'PLATINUM GOAL' (Gleaming gold/platinum record disc)
  if (universeId === 'vinyl-shop') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(24, 18, 10, 0.38))' }}
        aria-label="PLATINUM GOAL enamel badge"
      >
        <defs>
          <linearGradient id={`vn-disc-${uid}`} x1="15" y1="15" x2="125" y2="125" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2B8" />
            <stop offset="28%" stopColor="#D4A63E" />
            <stop offset="52%" stopColor="#FAF0BE" />
            <stop offset="76%" stopColor="#B48526" />
            <stop offset="100%" stopColor="#F5DC87" />
          </linearGradient>
          <path id={`vn-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        <circle cx="70" cy="70" r="61" fill={`url(#vn-disc-${uid})`} stroke="#2B2316" strokeWidth="2" />

        {/* Concentric Vinyl Microgrooves */}
        {[53, 47, 41, 35, 29].map((r) => (
          <circle key={r} cx="70" cy="70" r={r} fill="none" stroke="rgba(45,33,14,0.28)" strokeWidth="1" />
        ))}

        {/* Diagonal Specular Sheen */}
        <path d="M28 42 L98 112" stroke="#FFFFFF" strokeWidth="12" opacity="0.22" strokeLinecap="round" />

        {/* Dark Center Label */}
        <circle cx="70" cy="70" r="22" fill="#1C1917" stroke="#F8E29A" strokeWidth="1.8" />
        <circle cx="70" cy="70" r="16" fill="none" stroke="#D4A63E" strokeWidth="0.9" strokeDasharray="3 2" />
        <circle cx="70" cy="70" r="5" fill="#F8E29A" />

        {/* Bottom Dark Arc Ribbon */}
        <path d="M 22,82 A 49,49 0 0,0 118,82" stroke="#1C1917" strokeWidth="14" strokeLinecap="round" fill="none" />
        <text fill="#FDE68A" fontSize="9.5" fontWeight="900" fontFamily="sans-serif" letterSpacing="1.5">
          <textPath href={`#vn-bot-${uid}`} startOffset="50%" textAnchor="middle">
            PLATINUM GOAL
          </textPath>
        </text>
      </svg>
    );
  }

  // 8. PARISIAN CORNER BAKERY — 'GRAND REVE' (Scalloped rose-gold medallion)
  if (universeId === 'parisian-bakery') {
    const scallops = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return { cx: 70 + Math.cos(a) * 53, cy: 70 + Math.sin(a) * 53 };
    });
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(128, 86, 74, 0.25))' }}
        aria-label="GRAND REVE enamel badge"
      >
        <defs>
          <linearGradient id={`pr-rg-${uid}`} x1="15" y1="15" x2="125" y2="125" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8D8CE" />
            <stop offset="48%" stopColor="#D79E8E" />
            <stop offset="78%" stopColor="#F2C8BC" />
            <stop offset="100%" stopColor="#B87E6E" />
          </linearGradient>
          <radialGradient id={`pr-in-${uid}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FCE9E2" />
            <stop offset="75%" stopColor="#E4B1A3" />
            <stop offset="100%" stopColor="#C99182" />
          </radialGradient>
        </defs>
        {/* White die-cut scalloped backing */}
        {scallops.map((s, idx) => (
          <circle key={`w-${idx}`} cx={s.cx} cy={s.cy} r="13.5" fill="#FFFFFF" />
        ))}
        <circle cx="70" cy="70" r="56" fill="#FFFFFF" />

        {/* Rose-Gold Scalloped Rim */}
        {scallops.map((s, idx) => (
          <circle key={`r-${idx}`} cx={s.cx} cy={s.cy} r="10.2" fill={`url(#pr-rg-${uid})`} />
        ))}
        <circle cx="70" cy="70" r="53" fill={`url(#pr-rg-${uid})`} />
        <circle cx="70" cy="70" r="46" fill={`url(#pr-in-${uid})`} stroke="#9E6A5C" strokeWidth="1.2" />
        <circle cx="70" cy="70" r="41" fill="none" stroke="#FFF4EE" strokeWidth="1" strokeDasharray="2.5 2.5" />

        {/* Delicate Filigree Top & Bottom */}
        <path d="M52 44 Q70 34 88 44" stroke="#7A4C3F" strokeWidth="1.4" fill="none" />
        <circle cx="70" cy="39" r="2.2" fill="#7A4C3F" />
        <path d="M52 96 Q70 106 88 96" stroke="#7A4C3F" strokeWidth="1.4" fill="none" />
        <circle cx="70" cy="101" r="2.2" fill="#7A4C3F" />

        {/* Embossed Serif Lettering */}
        <text x="70" y="67" textAnchor="middle" fill="#5D372C" fontSize="14.5" fontWeight="700" fontFamily="Georgia, serif" letterSpacing="1.8">
          GRAND
        </text>
        <text x="70" y="84" textAnchor="middle" fill="#5D372C" fontSize="15.5" fontWeight="700" fontFamily="Georgia, serif" letterSpacing="2.4">
          REVE
        </text>
      </svg>
    );
  }

  // 9. GRAND ALPINE CHALET — 'PEAK ASCENT' (Alpine mountain & compass bronze)
  if (universeId === 'alpine-chalet') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        className={`select-none ${className}`}
        style={{ filter: 'drop-shadow(0 6px 12px rgba(42, 24, 12, 0.36))' }}
        aria-label="PEAK ASCENT enamel badge"
      >
        <defs>
          <linearGradient id={`al-rim-${uid}`} x1="14" y1="14" x2="126" y2="126" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DEB578" />
            <stop offset="50%" stopColor="#9B6736" />
            <stop offset="100%" stopColor="#5C3818" />
          </linearGradient>
          <linearGradient id={`al-sky-${uid}`} x1="70" y1="26" x2="70" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#58707D" />
            <stop offset="100%" stopColor="#C9A87A" />
          </linearGradient>
          <path id={`al-top-${uid}`} d="M 27,70 A 43,43 0 1,1 113,70" />
          <path id={`al-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
        </defs>
        <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
        <circle cx="70" cy="70" r="61" fill={`url(#al-rim-${uid})`} stroke="#452710" strokeWidth="1.6" />
        <circle cx="70" cy="70" r="54" fill="#6F4322" stroke="#E5C088" strokeWidth="1.2" />
        <circle cx="70" cy="70" r="38" fill={`url(#al-sky-${uid})`} stroke="#E5C088" strokeWidth="1.8" />

        {/* Alpine Mountain Peaks inside inner medallion */}
        <path d="M35 84 L56 54 L70 72 L86 48 L105 84 Z" fill="#3E2A1C" />
        {/* Snow caps */}
        <path d="M56 54 L50 63 L56 61 L62 64 Z" fill="#F8F3E8" />
        <path d="M86 48 L79 60 L85 57 L92 61 Z" fill="#F8F3E8" />
        {/* Compass sun star */}
        <circle cx="67" cy="46" r="4" fill="#F5DFAA" />

        <text fill="#F7E4BD" fontSize="10.5" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="2.4">
          <textPath href={`#al-top-${uid}`} startOffset="50%" textAnchor="middle">
            PEAK
          </textPath>
        </text>
        <text fill="#F7E4BD" fontSize="10" fontWeight="800" fontFamily="Georgia, serif" letterSpacing="2">
          <textPath href={`#al-bot-${uid}`} startOffset="50%" textAnchor="middle">
            ASCENT
          </textPath>
        </text>
      </svg>
    );
  }

  // 10. THE CAT & MOUSE CHASE — 'CHASE THE DREAM' (Cartoon gold Swiss cheese medallion)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      className={`select-none ${className}`}
      style={{ filter: 'drop-shadow(0 6px 12px rgba(92, 62, 18, 0.3))' }}
      aria-label="CHASE THE DREAM enamel badge"
    >
      <defs>
        <radialGradient id={`cm-coin-${uid}`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="55%" stopColor="#F5C542" />
          <stop offset="100%" stopColor="#C98A1B" />
        </radialGradient>
        <path id={`cm-top-${uid}`} d="M 27,70 A 43,43 0 1,1 113,70" />
        <path id={`cm-bot-${uid}`} d="M 116,74 A 46,46 0 0,1 24,74" />
      </defs>
      <circle cx="70" cy="70" r="66" fill="#FFFFFF" />
      <circle cx="70" cy="70" r="61" fill={`url(#cm-coin-${uid})`} stroke="#5C3D12" strokeWidth="2" />
      <circle cx="70" cy="70" r="53" fill="none" stroke="#FFF6C7" strokeWidth="1.6" />

      {/* Center Cartoon Swiss Cheese Wedge */}
      <g transform="translate(41, 47)">
        <path d="M4 26 L30 6 C42 8 51 14 54 24 L4 26 Z" fill="#FFE784" stroke="#4A3214" strokeWidth="2" strokeLinejoin="round" />
        <path d="M4 26 L54 24 L52 42 L4 44 Z" fill="#F2B830" stroke="#4A3214" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="17" cy="35" r="4" fill="#C48212" stroke="#4A3214" strokeWidth="1.2" />
        <circle cx="35" cy="33" r="4.8" fill="#C48212" stroke="#4A3214" strokeWidth="1.2" />
        <circle cx="46" cy="36" r="2.8" fill="#C48212" stroke="#4A3214" strokeWidth="1.2" />
      </g>

      {/* Playful Sparkles */}
      <path d="M36 56 L38 61 L43 63 L38 65 L36 70 L34 65 L29 63 L34 61 Z" fill="#FFFDF0" />
      <path d="M104 52 L105.5 55.5 L109 57 L105.5 58.5 L104 62 L102.5 58.5 L99 57 L102.5 55.5 Z" fill="#FFFDF0" />

      <text fill="#52320B" fontSize="10.2" fontWeight="900" fontFamily="sans-serif" letterSpacing="2">
        <textPath href={`#cm-top-${uid}`} startOffset="50%" textAnchor="middle">
          CHASE
        </textPath>
      </text>
      <text fill="#52320B" fontSize="9.2" fontWeight="900" fontFamily="sans-serif" letterSpacing="1.4">
        <textPath href={`#cm-bot-${uid}`} startOffset="50%" textAnchor="middle">
          THE DREAM
        </textPath>
      </text>
    </svg>
  );
};
