import React from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  GripVertical,
  ImagePlus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { CheckItem, UniverseId, UserGoal } from '../types';
import {
  isPart2Theme,
  TactileVisionCardPart2,
  VisionBoardSurfacePart2,
} from './visionBoardThemesPart2';

export type VisionCardStyle = 'auto' | 'polaroid' | 'note' | 'badge' | 'framed';

export const VISION_CARD_STYLE_OPTIONS: Array<{ id: VisionCardStyle; label: string }> = [
  { id: 'auto', label: 'Auto (Organic Mix)' },
  { id: 'polaroid', label: 'Polaroid Photo' },
  { id: 'framed', label: 'Clipped / Taped Print' },
  { id: 'note', label: 'Sticky / Parchment Note' },
  { id: 'badge', label: 'Emblem / Patch / CRT' },
];

const CARD_TILTS = ['-1.9deg', '1.6deg', '-1.2deg', '2deg', '-1.5deg', '1.3deg'];

const COMIC_ACTION_WORDS = ['POW!', 'HEROIC GOAL', 'BOOM!', 'LEVEL UP!', 'ZAP!', 'EPIC!'];

export function resolveVisionCardStyle(
  goal: UserGoal,
  idx: number,
  hasValidImage: boolean,
  override?: VisionCardStyle
): Exclude<VisionCardStyle, 'auto'> {
  if (override && override !== 'auto') {
    // If user chose polaroid/framed without a photo, still honor it cleanly with a themed plate
    return override;
  }
  if (hasValidImage) {
    return idx % 3 === 1 ? 'framed' : 'polaroid';
  }
  return idx % 2 === 0 ? 'note' : 'badge';
}

/* ============================================================================
   SVG TACTILE PROPS: Binder Clips, Pushpins, Paperclips, Washi Tape, Stickers
   (Pure inline SVG + standard hex/rgba so html2canvas captures 100% crisply!)
   ============================================================================ */

const BrassBinderClip: React.FC<{ color?: string; className?: string }> = ({
  color = '#9B6B43',
  className = '',
}) => (
  <svg
    width="34"
    height="34"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-md ${className}`}
  >
    {/* Wire handles */}
    <path
      d="M12 18 C9 8, 12 3, 18 3 C24 3, 27 8, 24 18"
      stroke="#B88B58"
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M14.5 18 C13 11, 14.5 7, 18 7 C21.5 7, 23 11, 21.5 18"
      stroke="#E6C28B"
      strokeWidth="1.2"
      strokeLinecap="round"
      fill="none"
    />
    {/* Metallic clip jaw */}
    <path d="M8 17 H28 L30 30 H6 L8 17 Z" fill={color} stroke="#4A2F1B" strokeWidth="1.2" />
    <rect x="7" y="27" width="22" height="3.2" rx="1.2" fill="#E6C28B" opacity="0.55" />
    <circle cx="13" cy="22" r="1.4" fill="#F8E2B4" opacity="0.7" />
    <circle cx="23" cy="22" r="1.4" fill="#F8E2B4" opacity="0.7" />
  </svg>
);

const GoldBinderClip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <BrassBinderClip color="#C8A24A" className={className} />
);

const SilverPaperclip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="26"
    height="44"
    viewBox="0 0 26 44"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <path
      d="M8 34 V11 C8 6 18 6 18 11 V33 C18 37 11 37 11 33 V14 C11 11.5 15 11.5 15 14 V30"
      stroke="#9CA3AF"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M7.5 34 V11 C7.5 6.5 17.5 6.5 17.5 11"
      stroke="#F3F4F6"
      strokeWidth="0.9"
      strokeLinecap="round"
    />
  </svg>
);

const PushPinSvg: React.FC<{ color: string; rim?: string; className?: string }> = ({
  color,
  rim = '#FFFFFF',
  className = '',
}) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-md ${className}`}
  >
    <circle cx="12" cy="12" r="8.5" fill={color} stroke={rim} strokeWidth="1.6" />
    <circle cx="9.5" cy="9.5" r="2.7" fill="#FFFFFF" opacity="0.55" />
    <circle cx="12" cy="12" r="3" fill="#000000" opacity="0.12" />
  </svg>
);

const ComicStarburstBadge: React.FC<{ text: string; bg: string; fg?: string; className?: string }> = ({
  text,
  bg,
  fg = '#111111',
  className = '',
}) => (
  <div
    className={`pointer-events-none select-none relative inline-flex items-center justify-center ${className}`}
    style={{ minWidth: 68, height: 50 }}
  >
    <svg
      viewBox="0 0 110 76"
      className="absolute inset-0 w-full h-full drop-shadow-[2px_2px_0px_#111111]"
      aria-hidden="true"
    >
      <polygon
        points="55,3 66,18 88,8 82,27 106,32 88,45 102,62 78,58 72,73 55,60 38,73 32,58 8,62 22,45 4,32 28,27 22,8 44,18"
        fill={bg}
        stroke="#111111"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
    <span
      className="relative z-10 px-2 text-center font-black uppercase leading-none tracking-tight"
      style={{
        color: fg,
        fontSize: text.length > 7 ? '9px' : '11px',
        fontFamily: 'var(--era-font-display)',
      }}
    >
      {text}
    </span>
  </div>
);

/* ============================================================================
   1. TACTILE VISION BOARD CANVAS (5 TARGET THEMES + CLEAN FALLBACK)
   ============================================================================ */

interface VisionBoardSurfaceProps {
  universeId: UniverseId;
  children: React.ReactNode;
  boardRef?: React.RefObject<HTMLDivElement | null>;
  pdfHeader?: {
    title: string;
    subtitle: string;
    themeName: string;
    motto: string;
  };
  isExportingPdf?: boolean;
}

export const VisionBoardSurface: React.FC<VisionBoardSurfaceProps> = ({
  universeId,
  children,
  boardRef,
  pdfHeader,
  isExportingPdf = false,
}) => {
  // --- 1. COMIC HEROES (Ref Image 1) ---
  if (universeId === 'comic-heroes') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-7"
        style={{
          backgroundColor: '#FACC15',
          border: '3.5px solid #141414',
          borderRadius: '10px',
          boxShadow: '6px 6px 0px #141414',
        }}
      >
        {/* Pop-Art Comic Multi-Panel Backdrop with Halftone Ben-Day Dots */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <defs>
            <pattern id="comicHalftoneDark" width="12" height="12" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="2.2" fill="#111111" opacity="0.14" />
            </pattern>
            <pattern id="comicHalftoneLight" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="1.8" fill="#FFFFFF" opacity="0.25" />
            </pattern>
          </defs>
          {/* Top-left yellow panel */}
          <polygon points="0,0 590,0 530,430 0,480" fill="#FCD34D" />
          <polygon points="0,0 590,0 530,430 0,480" fill="url(#comicHalftoneDark)" />
          {/* Top-right cyan panel */}
          <polygon points="590,0 1200,0 1200,360 530,430" fill="#4DB4D7" />
          <polygon points="590,0 1200,0 1200,360 530,430" fill="url(#comicHalftoneLight)" />
          {/* Bottom-left cyan/cream panel */}
          <polygon points="0,480 530,430 470,760 0,760" fill="#52B7D8" />
          <polygon points="0,480 530,430 470,760 0,760" fill="url(#comicHalftoneDark)" />
          {/* Bottom-right coral red panel */}
          <polygon points="530,430 1200,360 1200,760 470,760" fill="#E6524B" />
          <polygon points="530,430 1200,360 1200,760 470,760" fill="url(#comicHalftoneDark)" />
          {/* Comic white cloud corner bursts */}
          <path d="M0,0 L165,0 C140,55 90,95 0,115 Z" fill="#FAF6EC" stroke="#141414" strokeWidth="3.5" />
          <path d="M1040,0 L1200,0 L1200,150 C1120,120 1070,65 1040,0 Z" fill="#FAF6EC" stroke="#141414" strokeWidth="3.5" />
          {/* Thick ink panel divider lines */}
          <line x1="590" y1="0" x2="470" y2="760" stroke="#141414" strokeWidth="4" />
          <line x1="0" y1="480" x2="1200" y2="360" stroke="#141414" strokeWidth="4" />
          {/* Comic lightning bolts */}
          <polygon
            points="1065,585 1085,545 1072,545 1094,505 1068,535 1080,535"
            fill="#FDE047"
            stroke="#141414"
            strokeWidth="2.5"
          />
          <polygon
            points="118,670 142,630 128,630 150,590 122,622 135,622"
            fill="#FDE047"
            stroke="#141414"
            strokeWidth="2.5"
          />
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FFFDF7] px-4 py-3 border-[3px] border-[#141414] shadow-[4px_4px_0px_#141414]">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-[#E6524B]">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#111111]">
                {pdfHeader.title}
              </h2>
              <p className="text-xs font-semibold text-[#334155]">{pdfHeader.subtitle}</p>
            </div>
            <p className="text-xs font-bold italic text-[#111111] text-right max-w-xs">
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 2. ENCHANTED STUDIO (Ref Image 2) ---
  if (universeId === 'enchanted-studio') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#BA8B59',
          backgroundImage:
            'radial-gradient(rgba(82, 48, 22, 0.24) 1.2px, transparent 1.2px), radial-gradient(rgba(246, 224, 189, 0.26) 1px, transparent 1px), linear-gradient(135deg, #C29563 0%, #B07F4E 55%, #BA8A58 100%)',
          backgroundSize: '14px 14px, 22px 22px, 100% 100%',
          backgroundPosition: '0 0, 7px 7px, 0 0',
          border: '6px solid #8F633B',
          borderRadius: '14px',
          boxShadow: 'inset 0 0 42px rgba(68, 39, 16, 0.34), 0 12px 30px rgba(45, 29, 14, 0.22)',
        }}
      >
        {/* Soft Watercolor Botanical Corner Washes + Pressed Fern Sticker */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Top-right sage watercolor wash */}
          <path
            d="M840,0 L1200,0 L1200,260 C1120,245 1030,210 950,145 C895,98 870,48 840,0 Z"
            fill="#F4EDE0"
            opacity="0.72"
          />
          <circle cx="1095" cy="95" r="115" fill="#9BB597" opacity="0.34" />
          <circle cx="1165" cy="180" r="80" fill="#B8C9AE" opacity="0.28" />
          {/* Bottom-left watercolor paper edge */}
          <path
            d="M0,530 C85,555 155,610 230,760 L0,760 Z"
            fill="#EFE5D0"
            opacity="0.78"
          />
          <circle cx="80" cy="680" r="95" fill="#8FA987" opacity="0.32" />
          {/* Pressed botanical fern silhouette bottom-left */}
          <g transform="translate(32, 505) rotate(-14)" opacity="0.88">
            <path d="M40,185 Q46,95 55,12" stroke="#4D6B44" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <g key={i} transform={`translate(${42 + i * 1.8}, ${160 - i * 21})`}>
                <ellipse cx="-18" cy="-4" rx="19" ry="5.5" transform="rotate(-24)" fill="#5E7D52" stroke="#FAF6EE" strokeWidth="1.5" />
                <ellipse cx="18" cy="-4" rx="19" ry="5.5" transform="rotate(24)" fill="#6C8B5F" stroke="#FAF6EE" strokeWidth="1.5" />
              </g>
            ))}
          </g>
          {/* Delicate botanical twig top-right */}
          <g transform="translate(1065, 34) rotate(12)" opacity="0.78">
            <path d="M25,135 Q45,75 68,14" stroke="#6E7755" strokeWidth="2.5" fill="none" />
            <ellipse cx="32" cy="70" rx="12" ry="5" transform="rotate(-35 32 70)" fill="#8B9E75" />
            <ellipse cx="56" cy="52" rx="12" ry="5" transform="rotate(30 56 52)" fill="#8B9E75" />
            <circle cx="68" cy="16" r="6" fill="#D9B375" />
            <circle cx="52" cy="24" r="4.5" fill="#E6C995" />
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FBF6EA] px-5 py-3.5 rounded-lg border border-[#C6B393] shadow-md">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#6B8060]">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2
                className="text-2xl font-bold text-[#3D2E1E]"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {pdfHeader.title}
              </h2>
              <p className="text-xs text-[#6E5C49]">{pdfHeader.subtitle}</p>
            </div>
            <p
              className="text-base text-[#5C4936] text-right max-w-xs"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 3. SPACE ODYSSEY (Ref Image 3) ---
  if (universeId === 'space-odyssey') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#0D192E',
          backgroundImage:
            'radial-gradient(circle at 22% 18%, rgba(88, 129, 206, 0.22), transparent 44%), radial-gradient(circle at 82% 24%, rgba(168, 130, 212, 0.16), transparent 40%), linear-gradient(155deg, #0B1528 0%, #132341 54%, #0A1324 100%)',
          border: '1.5px solid rgba(212, 180, 118, 0.38)',
          borderRadius: '16px',
          boxShadow: 'inset 0 0 60px rgba(0, 0, 0, 0.45), 0 18px 36px rgba(4, 10, 24, 0.45)',
        }}
      >
        {/* Star-Chart Constellations, Compass Rose & Lunar Phase Strip */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Compass rose + orbital arcs top-right */}
          <g transform="translate(1055, 115)" opacity="0.34" stroke="#D8BE86" fill="none">
            <circle cx="0" cy="0" r="140" strokeWidth="1" strokeDasharray="3 5" />
            <circle cx="0" cy="0" r="95" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="46" strokeWidth="1" />
            <line x1="0" y1="-64" x2="0" y2="64" strokeWidth="1.4" />
            <line x1="-64" y1="0" x2="64" y2="0" strokeWidth="1.4" />
            <polygon points="0,-54 9,-9 54,0 9,9 0,54 -9,9 -54,0 -9,-9" fill="#D8BE86" opacity="0.35" />
            <text x="-5" y="-70" fill="#D8BE86" fontSize="14" fontFamily="serif">N</text>
            <text x="72" y="5" fill="#D8BE86" fontSize="14" fontFamily="serif">E</text>
            <text x="-5" y="82" fill="#D8BE86" fontSize="14" fontFamily="serif">S</text>
            <text x="-84" y="5" fill="#D8BE86" fontSize="14" fontFamily="serif">W</text>
          </g>
          {/* Bottom-left celestial arc */}
          <g transform="translate(70, 690)" opacity="0.24" stroke="#93C5FD" fill="none">
            <circle cx="0" cy="0" r="170" strokeWidth="1" />
            <circle cx="0" cy="0" r="120" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="-150" y1="0" x2="150" y2="0" strokeWidth="0.9" />
            <line x1="0" y1="-150" x2="0" y2="150" strokeWidth="0.9" />
          </g>
          {/* Subtle golden constellations */}
          <g stroke="#E6C98B" strokeWidth="1" opacity="0.45">
            <polyline points="80,145 128,118 165,152 212,130" fill="none" />
            <polyline points="920,340 970,318 1015,355 1068,332" fill="none" />
            <polyline points="560,645 612,615 655,660 704,630" fill="none" />
          </g>
          {[
            [80, 145], [128, 118], [165, 152], [212, 130],
            [920, 340], [970, 318], [1015, 355], [1068, 332],
            [560, 645], [612, 615], [655, 660], [704, 630],
            [340, 82], [750, 96], [420, 710], [1120, 590], [140, 410],
          ].map(([cx, cy], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={i % 4 === 0 ? 2.6 : 1.6}
              fill={i % 3 === 0 ? '#FDE68A' : '#E2E8F0'}
              opacity={0.75}
            />
          ))}
          {/* Moon phase decorative washi strip top-right */}
          <g transform="translate(970, 278) rotate(8)" opacity="0.72">
            <rect x="0" y="0" width="150" height="28" rx="2" fill="#23375C" stroke="#D8BE86" strokeWidth="0.8" />
            <circle cx="24" cy="14" r="7" fill="#D8BE86" />
            <circle cx="27" cy="14" r="6" fill="#23375C" />
            <circle cx="50" cy="14" r="7" fill="#D8BE86" />
            <circle cx="53" cy="14" r="5" fill="#23375C" />
            <circle cx="75" cy="14" r="7.5" fill="#F3DEB0" />
            <circle cx="100" cy="14" r="7" fill="#D8BE86" />
            <circle cx="97" cy="14" r="5" fill="#23375C" />
            <circle cx="126" cy="14" r="7" fill="#D8BE86" />
            <circle cx="123" cy="14" r="6" fill="#23375C" />
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#162747] px-5 py-3.5 rounded-xl border border-[#D8BE86]/45">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E6C98B]">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2 className="text-xl font-bold text-[#F8FAFC]">{pdfHeader.title}</h2>
              <p className="text-xs text-[#CBD5E1]">{pdfHeader.subtitle}</p>
            </div>
            <p className="text-xs italic text-[#E6C98B] text-right max-w-xs">
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 4. RETRO ARCADE (Ref Image 4) ---
  if (universeId === 'retro-arcade') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#0D1528',
          backgroundImage:
            'linear-gradient(rgba(56, 189, 248, 0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.14) 1px, transparent 1px), radial-gradient(circle at 18% 18%, rgba(236, 72, 153, 0.16), transparent 42%), radial-gradient(circle at 86% 80%, rgba(139, 92, 246, 0.18), transparent 45%)',
          backgroundSize: '34px 34px, 34px 34px, 100% 100%, 100% 100%',
          border: '2px solid rgba(56, 189, 248, 0.48)',
          borderRadius: '14px',
          boxShadow: '0 0 28px rgba(56, 189, 248, 0.18), inset 0 0 40px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Synthwave Grid Corners & Pixel-Art Stickers */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Pixel Heart Sticker (bottom-left) */}
          <g transform="translate(24, 650) scale(1.2)" opacity="0.9">
            <rect x="6" y="0" width="8" height="6" fill="#FF3B8D" />
            <rect x="20" y="0" width="8" height="6" fill="#FF3B8D" />
            <rect x="2" y="6" width="30" height="8" fill="#FF3B8D" />
            <rect x="6" y="14" width="22" height="6" fill="#FF3B8D" />
            <rect x="10" y="20" width="14" height="6" fill="#FF3B8D" />
            <rect x="14" y="26" width="6" height="4" fill="#FF3B8D" />
            <rect x="8" y="6" width="4" height="4" fill="#FFD1E6" />
          </g>
          {/* Pixel Mushroom Sticker (bottom-right) */}
          <g transform="translate(1115, 575)" opacity="0.92">
            <rect x="10" y="2" width="28" height="6" fill="#EF4444" />
            <rect x="4" y="8" width="40" height="16" fill="#EF4444" />
            <rect x="12" y="10" width="8" height="8" fill="#FFFFFF" />
            <rect x="28" y="10" width="8" height="8" fill="#FFFFFF" />
            <rect x="12" y="24" width="24" height="14" fill="#FDE68A" />
            <rect x="18" y="27" width="3" height="6" fill="#111827" />
            <rect x="27" y="27" width="3" height="6" fill="#111827" />
          </g>
          {/* Retro Cassette Tape Sticker (bottom-right corner) */}
          <g transform="translate(1070, 678) rotate(8)" opacity="0.88">
            <rect x="0" y="0" width="82" height="50" rx="4" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.5" />
            <rect x="8" y="8" width="66" height="24" rx="2" fill="#0F172A" />
            <circle cx="26" cy="20" r="6" fill="#F472B6" />
            <circle cx="56" cy="20" r="6" fill="#F472B6" />
            <rect x="16" y="38" width="50" height="8" rx="1" fill="#1E293B" />
          </g>
          {/* Pixel Star Sticker (top-right) */}
          <g transform="translate(1126, 26)" opacity="0.9">
            <polygon
              points="20,2 25,14 38,14 28,22 32,35 20,27 8,35 12,22 2,14 15,14"
              fill="#FACC15"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#141F3A] px-5 py-3.5 rounded-lg border-2 border-[#EC4899]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#38BDF8] era-mono">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2 className="text-xl font-bold text-[#F472B6]">{pdfHeader.title}</h2>
              <p className="text-xs text-[#CBD5E1]">{pdfHeader.subtitle}</p>
            </div>
            <p className="text-xs font-bold text-[#4ADE80] era-mono text-right max-w-xs">
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 5. PASTEL SCRAPBOOK (Ref Image 5) ---
  if (universeId === 'pastel-scrapbook') {
    return (
      <div
        ref={boardRef}
        className="relative p-3 sm:p-4"
        style={{
          backgroundColor: '#C59A6C',
          backgroundImage:
            'radial-gradient(rgba(96, 61, 28, 0.22) 1.2px, transparent 1.2px), radial-gradient(rgba(255, 240, 215, 0.25) 1px, transparent 1px)',
          backgroundSize: '12px 12px, 19px 19px',
          borderRadius: '16px',
          border: '2px solid #A87C50',
          boxShadow: '0 10px 28px rgba(100, 72, 46, 0.18)',
        }}
      >
        {/* Cream Grid Scrapbook Paper Inside Corkboard Frame */}
        <div
          className="relative overflow-hidden p-5 sm:p-7"
          style={{
            backgroundColor: '#FBF6EB',
            backgroundImage:
              'linear-gradient(rgba(210, 195, 168, 0.42) 1px, transparent 1px), linear-gradient(90deg, rgba(210, 195, 168, 0.42) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            borderRadius: '10px',
            border: '1px solid #DFD3BC',
            boxShadow: 'inset 0 0 24px rgba(173, 145, 111, 0.14)',
          }}
        >
          {/* Decorative pressed daisy & soft watercolor coffee ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 760"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <circle cx="710" cy="110" r="24" fill="none" stroke="#DEC9AE" strokeWidth="3" opacity="0.45" />
            <circle cx="745" cy="155" r="14" fill="#F2D7D5" opacity="0.4" />
            {/* Pressed Pastel Daisy Sticker bottom-right */}
            <g transform="translate(1095, 635) rotate(-12)" opacity="0.88">
              <path d="M24,95 Q28,62 32,38" stroke="#7E9F72" strokeWidth="3.5" fill="none" strokeLinecap="round" />
              <ellipse cx="14" cy="70" rx="11" ry="4.5" transform="rotate(-25 14 70)" fill="#98B78C" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse
                  key={deg}
                  cx="32"
                  cy="22"
                  rx="6"
                  ry="14"
                  transform={`rotate(${deg} 32 34)`}
                  fill="#F6CFCB"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              ))}
              <circle cx="32" cy="34" r="7.5" fill="#E8B968" />
            </g>
          </svg>

          {isExportingPdf && pdfHeader && (
            <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FFFFFF] px-5 py-3.5 rounded-lg border border-[#E5D7C3] shadow-sm">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D97C8B]">
                  MY ERA · {pdfHeader.themeName}
                </p>
                <h2
                  className="text-2xl font-bold text-[#3F352E]"
                  style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
                >
                  {pdfHeader.title}
                </h2>
                <p className="text-xs text-[#7D6D60]">{pdfHeader.subtitle}</p>
              </div>
              <p
                className="text-base text-[#8C6D63] text-right max-w-xs"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                “{pdfHeader.motto}”
              </p>
            </div>
          )}

          <div className="relative z-10">{children}</div>
        </div>
      </div>
    );
  }

  // --- PART 2 (THEMES 6–10): Cat & Mouse Chase, Alpine Chalet, Parisian Bakery, Vinyl Shop, Storybook Treehouse ---
  if (isPart2Theme(universeId)) {
    return (
      <VisionBoardSurfacePart2
        universeId={universeId}
        boardRef={boardRef}
        pdfHeader={pdfHeader}
        isExportingPdf={isExportingPdf}
      >
        {children}
      </VisionBoardSurfacePart2>
    );
  }

  // --- GENERIC FALLBACK ---
  return (
    <div
      ref={boardRef}
      className="relative overflow-hidden p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--era-surface-alt)',
        backgroundImage:
          'radial-gradient(rgba(128, 128, 128, 0.25) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
        border: '1.5px solid var(--era-border-strong)',
        borderRadius: 'var(--era-radius-card)',
      }}
    >
      {isExportingPdf && pdfHeader && (
        <div
          className="mb-5 flex items-center justify-between gap-4 px-5 py-3.5"
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-accent)' }}>
              MY ERA · {pdfHeader.themeName}
            </p>
            <h2 className="text-xl font-bold era-display">{pdfHeader.title}</h2>
            <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
              {pdfHeader.subtitle}
            </p>
          </div>
          <p className="text-xs italic text-right max-w-xs" style={{ color: 'var(--era-text-secondary)' }}>
            “{pdfHeader.motto}”
          </p>
        </div>
      )}
      {children}
    </div>
  );
};

/* ============================================================================
   2. TACTILE VISION BOARD CARD (ALL 5 TARGET THEMES + CLEAN FALLBACK)
   ============================================================================ */

export interface TactileVisionCardProps {
  goal: UserGoal;
  idx: number;
  totalCount: number;
  universeId: UniverseId;
  categoryLabel: string;
  cardClass: string;
  hasValidImage: boolean;
  styleOverride?: VisionCardStyle;
  isExpanded: boolean;
  showArchived: boolean;
  isDragOver: boolean;
  isExportingPdf?: boolean;
  freeformMode?: boolean;
  milestoneDraft: string;
  onMilestoneDraftChange: (v: string) => void;
  onImageError: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onEdit: () => void;
  onRequestDelete: () => void;
  onBumpProgress: () => void;
  onToggleExpand: () => void;
  onMoveRelative: (dir: -1 | 1) => void;
  onArchive: () => void;
  onAddMilestone: (e: React.FormEvent) => void;
  onToggleMilestone: (mId: string) => void;
  onRemoveMilestone: (mId: string) => void;
  onQuickReplacePhoto: (file: File) => void;
}

export const TactileVisionCard: React.FC<TactileVisionCardProps> = ({
  goal,
  idx,
  totalCount,
  universeId,
  categoryLabel,
  cardClass,
  hasValidImage,
  styleOverride,
  isExpanded,
  showArchived,
  isDragOver,
  isExportingPdf = false,
  freeformMode = false,
  milestoneDraft,
  onMilestoneDraftChange,
  onImageError,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onEdit,
  onRequestDelete,
  onBumpProgress,
  onToggleExpand,
  onMoveRelative,
  onArchive,
  onAddMilestone,
  onToggleMilestone,
  onRemoveMilestone,
  onQuickReplacePhoto,
}) => {
  const milestones = goal.milestones || [];
  const resolvedStyle = resolveVisionCardStyle(goal, idx, hasValidImage, styleOverride);
  const tilt = isExportingPdf ? '0deg' : CARD_TILTS[idx % CARD_TILTS.length];
  const aspectChoices = ['aspect-[4/3]', 'aspect-[5/4]', 'aspect-square', 'aspect-[4/3]'];
  const photoAspect = aspectChoices[idx % aspectChoices.length];

  // Shared floating Edit / Delete / Quick-Action bar (hidden during PDF capture!)
  const renderCardActions = (darkCard = false) => {
    if (isExportingPdf) return null;
    const barBg = darkCard ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)';
    const barFg = darkCard ? '#F8FAFC' : '#1E293B';
    const barBorder = darkCard ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.16)';

    return (
      <div
        data-pdf-hide="true"
        className={`mt-2.5 flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg transition-opacity duration-200 ${
          isExpanded
            ? 'opacity-100'
            : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
        }`}
        style={{
          backgroundColor: barBg,
          color: barFg,
          border: `1px solid ${barBorder}`,
        }}
      >
        {!showArchived ? (
          <>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onEdit}
                aria-label={`Edit ${goal.title}`}
                title="Edit dream, photo & style"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold hover:opacity-80"
                style={{
                  backgroundColor: darkCard ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.07)',
                }}
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={onBumpProgress}
                className="px-2 py-1 rounded text-[11px] font-bold hover:opacity-80"
                style={{
                  backgroundColor: darkCard ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.07)',
                }}
              >
                +25%
              </button>
              <button
                type="button"
                onClick={onToggleExpand}
                className="px-1.5 py-1 rounded text-[11px] font-bold hover:opacity-80"
                style={{ color: darkCard ? '#93C5FD' : '#2563EB' }}
              >
                {isExpanded ? 'Hide' : `Steps (${milestones.length})`}
              </button>
            </div>
            <div className="flex items-center gap-0.5">
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => onMoveRelative(-1)}
                  aria-label="Move earlier"
                  className="p-1 opacity-75 hover:opacity-100"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              )}
              {idx < totalCount - 1 && (
                <button
                  type="button"
                  onClick={() => onMoveRelative(1)}
                  aria-label="Move later"
                  className="p-1 opacity-75 hover:opacity-100"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onArchive}
                aria-label="Archive dream"
                title="Archive dream"
                className="p-1 opacity-75 hover:opacity-100"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRequestDelete}
                aria-label={`Delete ${goal.title}`}
                title="Delete dream"
                className="p-1 hover:opacity-80"
                style={{ color: '#EF4444' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1 text-[11px] font-bold"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
            <button
              type="button"
              onClick={onRequestDelete}
              className="inline-flex items-center gap-1 text-[11px] font-bold"
              style={{ color: '#EF4444' }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        )}
      </div>
    );
  };

  // Shared Expandable Milestones Drawer
  const renderMilestonesDrawer = () => {
    if (!isExpanded || showArchived || isExportingPdf) return null;
    return (
      <div
        data-pdf-hide="true"
        className="mt-2.5 p-3 space-y-2 rounded-lg text-left"
        style={{
          backgroundColor: 'var(--era-surface)',
          color: 'var(--era-text-primary)',
          border: '1px solid var(--era-border-strong)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">
            Steps ({milestones.filter((m) => m.done).length}/{milestones.length})
          </span>
          <label
            className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
            style={{ color: 'var(--era-accent)' }}
          >
            <ImagePlus className="w-3 h-3" />
            {hasValidImage ? 'Swap Photo' : 'Add Photo'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onQuickReplacePhoto(f);
              }}
            />
          </label>
        </div>

        <form onSubmit={onAddMilestone} className="flex gap-1.5">
          <input
            type="text"
            maxLength={120}
            value={milestoneDraft}
            onChange={(e) => onMilestoneDraftChange(e.target.value)}
            placeholder="Add milestone step..."
            className="flex-1 px-2.5 py-1.5 text-xs outline-none rounded"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
            }}
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 text-xs font-bold rounded"
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
            }}
          >
            +
          </button>
        </form>

        {milestones.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onToggleMilestone(m.id)}
              className="flex items-center gap-2 text-left flex-1 min-w-0"
            >
              <span
                className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: m.done ? 'var(--era-success)' : 'var(--era-surface-alt)',
                  color: '#FFFFFF',
                  border: '1px solid var(--era-border)',
                }}
              >
                {m.done && <Check className="w-3 h-3" />}
              </span>
              <span className={m.done ? 'line-through opacity-60 truncate' : 'truncate'}>
                {m.title}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onRemoveMilestone(m.id)}
              aria-label="Remove milestone"
              style={{ color: 'var(--era-text-muted)' }}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    );
  };

  // Top-right quick Edit/Delete icon badges on hover (accessible even on circular badges!)
  const renderFloatingCornerTools = () => {
    if (isExportingPdf) return null;
    return (
      <div
        data-pdf-hide="true"
        className="absolute top-2 right-2 z-30 flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
      >
        {!showArchived && (
          <span
            className="p-1.5 rounded-full cursor-grab shadow"
            style={{ backgroundColor: 'rgba(15,23,42,0.82)', color: '#FFFFFF' }}
            title="Drag to reorder"
            aria-hidden="true"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>
        )}
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${goal.title}`}
          title="Edit dream"
          className="p-1.5 rounded-full shadow hover:scale-105 transition-transform"
          style={{ backgroundColor: 'rgba(15,23,42,0.85)', color: '#FFFFFF' }}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRequestDelete}
          aria-label={`Delete ${goal.title}`}
          title="Delete dream"
          className="p-1.5 rounded-full shadow hover:scale-105 transition-transform"
          style={{ backgroundColor: 'rgba(220,38,38,0.92)', color: '#FFFFFF' }}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const wrapperProps = freeformMode
    ? {
        className: 'group relative pt-3 select-none',
        style: {
          borderRadius: '10px',
        } as React.CSSProperties,
      }
    : {
        draggable: !showArchived && !isExportingPdf,
        onDragStart,
        onDragOver,
        onDragLeave,
        onDrop,
        onDragEnd,
        className:
          'group relative break-inside-avoid mb-8 pt-3 transition-all duration-300 ease-out hover:z-20 [transform:rotate(var(--pin-tilt))] hover:[transform:rotate(0deg)_translateY(-5px)] motion-reduce:[transform:none] motion-reduce:hover:[transform:none]',
        style: {
          '--pin-tilt': tilt,
          outline: isDragOver ? '3px dashed #38BDF8' : 'none',
          outlineOffset: '4px',
          borderRadius: '10px',
        } as React.CSSProperties,
      };

  /* ==========================================================================
     THEME 1: COMIC HEROES (Ref Image 1)
     ========================================================================== */
  if (universeId === 'comic-heroes') {
    const actionWord = COMIC_ACTION_WORDS[idx % COMIC_ACTION_WORDS.length];
    const tapeColors = ['#EF4444', '#FACC15', '#38BDF8'];
    const tapeBg = tapeColors[idx % tapeColors.length];
    const burstColors = ['#FACC15', '#EF4444', '#38BDF8'];
    const burstBg = burstColors[idx % burstColors.length];

    if (resolvedStyle === 'badge') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="relative mx-auto max-w-[300px] flex flex-col items-center">
            {/* Twin comic pushpins */}
            <PushPinSvg color="#EF4444" rim="#141414" className="absolute -top-2 left-10 z-20" />
            <PushPinSvg color="#FACC15" rim="#141414" className="absolute -top-2 right-10 z-20" />

            <div
              className="w-full aspect-square rounded-full flex flex-col items-center justify-center p-7 text-center relative"
              style={{
                backgroundColor: '#FFFDF7',
                border: '3.5px solid #141414',
                boxShadow: '5px 5px 0px #141414',
                color: '#141414',
              }}
            >
              <div
                className="absolute inset-2.5 rounded-full pointer-events-none"
                style={{ border: '2px dashed #141414', opacity: 0.35 }}
              />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E6524B]">
                {categoryLabel}
              </span>
              <h3 className="text-xl font-black leading-tight mt-1.5 px-2">{goal.title}</h3>
              {goal.notes && (
                <p className="text-xs font-semibold text-[#334155] line-clamp-2 mt-1.5 px-2">
                  {goal.notes}
                </p>
              )}
              <div className="mt-3 w-3/4 h-2.5 rounded-full bg-[#E5E7EB] border-2 border-[#141414] overflow-hidden">
                <div
                  className="h-full"
                  style={{ width: `${goal.progress}%`, backgroundColor: '#FACC15' }}
                />
              </div>
              <span className="text-[11px] font-black mt-1 era-mono">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="w-full">{renderMilestonesDrawer()}{renderCardActions(false)}</div>
          </div>
        </article>
      );
    }

    if (resolvedStyle === 'note') {
      const isSticky = idx % 2 === 1;
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          {isSticky ? (
            /* Bold Yellow Comic Sticky Note */
            <div
              className="relative p-5 pt-7"
              style={{
                backgroundColor: '#FFF07C',
                border: '3px solid #141414',
                boxShadow: '5px 5px 0px #141414',
                color: '#141414',
              }}
            >
              <PushPinSvg color="#38BDF8" rim="#141414" className="absolute -top-3 left-1/2 -translate-x-1/2 z-20" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E6524B]">
                {categoryLabel}
              </span>
              <h3 className="text-xl font-black uppercase leading-tight mt-1">{goal.title}</h3>
              {goal.notes && (
                <p className="text-xs font-bold leading-snug mt-2 text-[#1F2937]">{goal.notes}</p>
              )}
              <div className="mt-3 flex items-center justify-between text-[11px] font-black">
                <span>{goal.targetDate || 'MISSION IN PROGRESS!'}</span>
                <span>{goal.progress}%</span>
              </div>
              <div className="mt-1.5 h-2.5 bg-[#FFFDF7] border-2 border-[#141414] overflow-hidden">
                <div className="h-full bg-[#EF4444]" style={{ width: `${goal.progress}%` }} />
              </div>
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          ) : (
            /* Radial Speedline Comic Action Panel */
            <div
              className="relative p-5 pt-7 overflow-visible"
              style={{
                backgroundColor: '#FFFDF7',
                backgroundImage:
                  'repeating-conic-gradient(from 0deg, rgba(17,17,17,0.06) 0deg 6deg, transparent 6deg 14deg)',
                border: '3.5px solid #141414',
                boxShadow: '5px 5px 0px #141414',
                color: '#141414',
              }}
            >
              <ComicStarburstBadge
                text={actionWord}
                bg={burstBg}
                fg={burstBg === '#EF4444' ? '#FFFFFF' : '#141414'}
                className="absolute -top-5 -right-3 z-20 rotate-6"
              />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#2563EB]">
                {categoryLabel}
              </span>
              <h3 className="text-xl font-black leading-tight mt-1.5 pr-10">{goal.title}</h3>
              {goal.notes && (
                <p className="text-xs font-semibold leading-relaxed mt-2 text-[#334155]">
                  {goal.notes}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between text-[11px] font-black">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {goal.targetDate || 'HERO ERA'}
                </span>
                <span>{goal.progress}%</span>
              </div>
              <div className="mt-1.5 h-2.5 bg-[#E5E7EB] border-2 border-[#141414] overflow-hidden">
                <div className="h-full bg-[#FACC15]" style={{ width: `${goal.progress}%` }} />
              </div>
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          )}
        </article>
      );
    }

    /* Comic Heroes Polaroid / Photo Panel */
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {/* Comic Polka-Dot Washi Tape */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 z-20"
          style={{
            backgroundColor: tapeBg,
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.55) 1.5px, transparent 1.5px)',
            backgroundSize: '8px 8px',
            border: '2px solid #141414',
          }}
        />
        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FFFDF7',
            border: '3px solid #141414',
            boxShadow: '5px 5px 0px #141414',
            color: '#141414',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden border-2 border-[#141414] bg-[#FEF3C7]`}>
            {hasValidImage ? (
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#FEF08A]">
                <span className="text-xs font-black uppercase tracking-widest">{categoryLabel}</span>
              </div>
            )}
            <ComicStarburstBadge
              text={actionWord}
              bg={burstBg}
              fg={burstBg === '#EF4444' ? '#FFFFFF' : '#141414'}
              className="absolute bottom-2 right-2 z-10"
            />
          </div>

          <div className="pt-3 px-1 space-y-1">
            <h3 className="text-base font-black leading-tight">{goal.title}</h3>
            {goal.notes && (
              <p className="text-xs font-semibold text-[#334155] line-clamp-2">{goal.notes}</p>
            )}
            <div className="flex items-center justify-between text-[11px] font-black pt-1">
              <span className="uppercase text-[#E6524B]">{categoryLabel}</span>
              <span className="era-mono">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-2 bg-[#E5E7EB] border-2 border-[#141414] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${goal.progress}%`,
                  backgroundColor: goal.status === 'completed' ? '#22C55E' : '#38BDF8',
                }}
              />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 2: ENCHANTED STUDIO (Ref Image 2)
     ========================================================================== */
  if (universeId === 'enchanted-studio') {
    if (resolvedStyle === 'note' || resolvedStyle === 'badge') {
      const isKraftTag = resolvedStyle === 'badge';
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <PushPinSvg
            color="#9B7542"
            rim="#F6E6C3"
            className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20"
          />
          <div
            className="relative p-5 pt-6"
            style={{
              backgroundColor: isKraftTag ? '#D8BC95' : '#F4E8CD',
              backgroundImage:
                'radial-gradient(rgba(120, 82, 42, 0.08) 1px, transparent 1px)',
              backgroundSize: '12px 12px',
              border: isKraftTag ? '1.5px solid #A48155' : '1.5px dashed #C7B28E',
              borderRadius: isKraftTag ? '10px' : '4px',
              boxShadow: '0 8px 20px rgba(62, 37, 14, 0.28)',
              color: '#3A2C1E',
            }}
          >
            {/* Vintage botanical postage stamp corner */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 w-10 h-11 flex items-center justify-center border-2 border-dotted border-[#8C7A5B] bg-[#EFE3C4] text-[#647D56]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M5 19 C8 11, 14 7, 19 5 C17 12, 13 17, 5 19 Z" fill="#7D986D" opacity="0.7" />
                <path d="M5 19 L17 7" stroke="#4D6642" strokeWidth="1.5" />
              </svg>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#687C58]">
              {categoryLabel}
            </span>
            <h3
              className="text-2xl font-bold leading-snug mt-1 pr-10"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p
                className="text-[17px] leading-snug mt-1.5 text-[#534230]"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#6F5A43]">
              <span>{goal.targetDate || 'Botanical Milestone'}</span>
              <span className="era-mono font-bold text-[#4D6B44]">{goal.progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#DFCFAF] overflow-hidden">
              <div className="h-full bg-[#5D7C50]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    const usesBrassClips = resolvedStyle === 'framed';
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usesBrassClips ? (
          <div className="pointer-events-none absolute -top-2 inset-x-0 flex justify-between px-8 z-20">
            <BrassBinderClip />
            <BrassBinderClip />
          </div>
        ) : (
          /* Leafy Green Botanical Washi Tape */
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 z-20 flex items-center justify-center overflow-hidden rounded-[2px]"
            style={{
              backgroundColor: 'rgba(176, 198, 158, 0.86)',
              border: '1px solid rgba(114, 140, 96, 0.45)',
            }}
          >
            <svg width="86" height="18" viewBox="0 0 86 18" fill="none">
              <path d="M6 10 Q43 6 80 10" stroke="#536F46" strokeWidth="1.2" />
              {[14, 28, 43, 58, 72].map((x) => (
                <g key={x}>
                  <ellipse cx={x} cy="6" rx="4.5" ry="2.2" fill="#638054" />
                  <ellipse cx={x + 3} cy="12" rx="4.5" ry="2.2" fill="#638054" />
                </g>
              ))}
            </svg>
          </div>
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FAF5E9',
            border: '1px solid #D9CCB3',
            borderRadius: '4px',
            boxShadow: '0 10px 24px rgba(58, 35, 14, 0.3)',
            color: '#3B2E20',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#EAE0CA] border border-[#DFD2B8]`}>
            {hasValidImage ? (
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-[#E8DFC8] text-xs font-semibold text-[#6F5C47]">
                {categoryLabel}
              </div>
            )}
          </div>

          <div className="pt-3 px-1.5 space-y-1">
            <h3
              className="text-2xl font-bold leading-tight"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p
                className="text-[16px] leading-snug text-[#5D4B37] line-clamp-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#7D6A54]">
              <span className="uppercase tracking-wider font-semibold">{categoryLabel}</span>
              <span className="era-mono font-bold text-[#526E47]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E5D9C1] overflow-hidden">
              <div className="h-full bg-[#628056]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>

          {/* Cute Botanical Mushroom Sticker Accent */}
          {idx % 2 === 1 && (
            <svg
              aria-hidden="true"
              width="28"
              height="28"
              viewBox="0 0 32 32"
              className="pointer-events-none absolute -bottom-2 -right-2 drop-shadow"
            >
              <circle cx="16" cy="16" r="14" fill="#FAF5E9" />
              <path d="M6 16 C6 9, 26 9, 26 16 Z" fill="#C66B4E" />
              <circle cx="12" cy="13" r="1.5" fill="#FFF7EB" />
              <circle cx="19" cy="12" r="1.8" fill="#FFF7EB" />
              <rect x="13" y="16" width="6" height="9" rx="2" fill="#E8D8BE" />
            </svg>
          )}
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 3: SPACE ODYSSEY (Ref Image 3)
     ========================================================================== */
  if (universeId === 'space-odyssey') {
    if (resolvedStyle === 'badge') {
      /* Circular Embroidered Mission-Patch Badge */
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="relative mx-auto max-w-[280px] flex flex-col items-center">
            <div
              className="w-full aspect-square rounded-full flex flex-col items-center justify-center p-6 text-center relative"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #243C6B 0%, #142445 65%, #0D1830 100%)',
                border: '4px solid #D8B467',
                boxShadow: '0 12px 28px rgba(0, 0, 0, 0.5), 0 0 18px rgba(216, 180, 103, 0.25)',
                color: '#F8FAFC',
              }}
            >
              <div
                className="absolute inset-2 rounded-full pointer-events-none"
                style={{ border: '1.5px dashed rgba(243, 222, 168, 0.65)' }}
              />
              {/* Rocket emblem */}
              <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="mb-1">
                <path d="M18 4 C23 9, 25 16, 23 23 L13 23 C11 16, 13 9, 18 4 Z" fill="#F8FAFC" stroke="#D8B467" strokeWidth="1.5" />
                <circle cx="18" cy="14" r="3" fill="#38BDF8" />
                <path d="M13 19 L8 24 L13 24 Z" fill="#EF4444" />
                <path d="M23 19 L28 24 L23 24 Z" fill="#EF4444" />
                <path d="M15 24 L18 31 L21 24 Z" fill="#F59E0B" />
              </svg>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F3DEA8]">
                MISSION · {categoryLabel}
              </span>
              <h3 className="text-base font-extrabold leading-tight mt-1 px-2 text-white">
                {goal.title}
              </h3>
              {goal.notes && (
                <p className="text-[11px] text-[#CBD5E1] line-clamp-2 mt-1 px-3">{goal.notes}</p>
              )}
              <div className="mt-2.5 w-3/4 h-2 rounded-full bg-[#0B1528] border border-[#D8B467]/50 overflow-hidden">
                <div className="h-full bg-[#E6C578]" style={{ width: `${goal.progress}%` }} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#F3DEA8] mt-1 era-mono">
                {goal.progress}% IGNITION
              </span>
            </div>
            <div className="w-full">{renderMilestonesDrawer()}{renderCardActions(true)}</div>
          </div>
        </article>
      );
    }

    if (resolvedStyle === 'note') {
      const isBluePostIt = idx % 2 === 1;
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <PushPinSvg
            color="#C9A24B"
            rim="#FFF5D6"
            className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20"
          />
          <div
            className="relative p-5 pt-6"
            style={{
              backgroundColor: isBluePostIt ? '#92AEC9' : '#F4ECD8',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRadius: '3px',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.42), 0 0 16px rgba(244, 236, 216, 0.16)',
              color: '#111C33',
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#28406E]">
              {categoryLabel}
            </span>
            <h3
              className="text-2xl font-bold leading-snug mt-1"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-xs leading-relaxed mt-1.5 text-[#1E2E4D]">{goal.notes}</p>
            )}
            <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#1E3359]">
              <span>{goal.targetDate || 'TO THE MOON!'}</span>
              <span className="era-mono">{goal.progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-black/15 overflow-hidden">
              <div className="h-full bg-[#1E3A8A]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    const usesGoldClip = resolvedStyle === 'framed';
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usesGoldClip ? (
          <GoldBinderClip className="absolute -top-2 left-1/2 -translate-x-1/2 z-20" />
        ) : (
          /* Iridescent Celestial Washi Tape */
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-5 -rotate-2 z-20 rounded-[2px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(167,219,255,0.82), rgba(235,186,255,0.82), rgba(254,230,175,0.82), rgba(165,243,252,0.82))',
              border: '1px solid rgba(255,255,255,0.55)',
            }}
          />
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#F5F2EA',
            border: '1px solid rgba(226, 214, 188, 0.8)',
            borderRadius: '3px',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.48)',
            color: '#131F38',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#18294A]`}>
            {hasValidImage ? (
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[#CBD5E1]">
                {categoryLabel}
              </div>
            )}
            {/* Celestial Star Stamp Sticker */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-1 bg-[#142544] border-2 border-dotted border-[#F5F2EA] text-[#FDE68A] text-[10px] font-bold shadow"
            >
              ✦ ERA
            </div>
          </div>

          <div className="pt-3 px-1.5 space-y-1">
            <h3 className="text-sm font-extrabold leading-snug">{goal.title}</h3>
            {goal.notes && (
              <p
                className="text-[16px] leading-snug text-[#475569] line-clamp-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#64748B]">
              <span className="uppercase tracking-wider font-bold">{categoryLabel}</span>
              <span className="era-mono font-bold text-[#1E3A8A]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E2DDD0] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${goal.progress}%`,
                  background: 'linear-gradient(90deg, #3B82F6, #A855F7)',
                }}
              />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 4: RETRO ARCADE (Ref Image 4)
     ========================================================================== */
  if (universeId === 'retro-arcade') {
    if (resolvedStyle === 'badge') {
      /* Retro Beige CRT Monitor Frame */
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div
            className="relative p-3.5 rounded-xl"
            style={{
              backgroundColor: '#D9D2C1',
              border: '2.5px solid #8A8170',
              boxShadow: '0 12px 26px rgba(0, 0, 0, 0.55), inset 0 2px 0 rgba(255,255,255,0.65)',
            }}
          >
            {/* Dark CRT Screen */}
            <div
              className="rounded-lg p-4 space-y-2.5 text-center"
              style={{
                background: 'radial-gradient(circle at 50% 35%, #233352 0%, #101A2F 100%)',
                border: '3px solid #4B5563',
                color: '#E0F2FE',
              }}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#38BDF8] era-mono">
                {categoryLabel}
              </span>
              <h3 className="text-base font-extrabold leading-tight text-white">{goal.title}</h3>
              {goal.notes && (
                <p className="text-[11px] text-[#BAE6FD] line-clamp-2">{goal.notes}</p>
              )}
              {/* Golden Pixel Coins */}
              <div className="flex items-center justify-center gap-1.5 pt-1">
                {[20, 40, 60, 80, 100].map((step) => {
                  const earned = goal.progress >= step;
                  return (
                    <span
                      key={step}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black era-mono"
                      style={{
                        backgroundColor: earned ? '#FACC15' : '#1E293B',
                        color: earned ? '#713F12' : '#475569',
                        border: earned ? '1.5px solid #FEF08A' : '1px solid #334155',
                      }}
                    >
                      $
                    </span>
                  );
                })}
              </div>
              <div className="h-2.5 rounded-sm bg-[#091121] border border-[#38BDF8]/50 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${goal.progress}%`,
                    background: 'linear-gradient(90deg, #F59E0B, #FDE047)',
                  }}
                />
              </div>
              <span className="block text-[10px] era-mono text-[#FDE047]">
                SCORE: {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            {/* CRT Bottom Bezel LEDs */}
            <div className="flex items-center justify-between pt-2 px-1">
              <div className="flex gap-1">
                <span className="w-6 h-1.5 rounded-full bg-[#9CA3AF]" />
                <span className="w-6 h-1.5 rounded-full bg-[#9CA3AF]" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#F472B6]" />
              </div>
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    if (resolvedStyle === 'note') {
      /* Neon Purple Quest Sticky Note with +100 XP Badge */
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <PushPinSvg color="#C084FC" rim="#FFFFFF" className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-5 pt-7 rounded-sm"
            style={{
              background: 'linear-gradient(145deg, #9333EA 0%, #7C3AED 100%)',
              border: '1.5px solid rgba(216, 180, 254, 0.55)',
              boxShadow: '0 10px 26px rgba(124, 58, 237, 0.45)',
              color: '#FFFFFF',
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E9D5FF] era-mono">
              {categoryLabel}
            </span>
            <h3
              className="text-2xl font-bold leading-snug mt-1"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && <p className="text-xs text-[#F3E8FF] mt-1.5 leading-relaxed">{goal.notes}</p>}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] era-mono text-[#E9D5FF]">{goal.progress}% COMPLETE</span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-black era-mono"
                style={{
                  backgroundColor: '#14532D',
                  color: '#4ADE80',
                  border: '1.5px solid #4ADE80',
                  boxShadow: '0 0 10px rgba(74, 222, 128, 0.45)',
                }}
              >
                +100 XP
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-black/25 overflow-hidden">
              <div className="h-full bg-[#4ADE80]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(true)}
          </div>
        </article>
      );
    }

    const isCyanQuest = resolvedStyle === 'framed';
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {isCyanQuest ? (
          <>
            <PushPinSvg color="#4ADE80" rim="#FFFFFF" className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 -left-2 w-16 h-5 -rotate-24 z-20"
              style={{ backgroundColor: 'rgba(56, 189, 248, 0.72)' }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 -right-2 w-16 h-5 rotate-24 z-20"
              style={{ backgroundColor: 'rgba(56, 189, 248, 0.72)' }}
            />
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-5 -rotate-2 z-20"
              style={{ backgroundColor: 'rgba(236, 72, 153, 0.78)' }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 -left-2 w-16 h-4 rotate-30 z-20"
              style={{ backgroundColor: 'rgba(132, 204, 22, 0.78)' }}
            />
          </>
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#F8FAFC',
            border: isCyanQuest ? '2px solid #38BDF8' : '2px solid #F472B6',
            borderRadius: '4px',
            boxShadow: isCyanQuest
              ? '0 0 20px rgba(56, 189, 248, 0.32)'
              : '0 0 22px rgba(236, 72, 153, 0.35)',
            color: '#0F172A',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#1E1B4B]`}>
            {hasValidImage ? (
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#38BDF8] era-mono">
                {categoryLabel}
              </div>
            )}
            <span
              className="absolute bottom-2 right-2 px-2 py-0.5 text-[10px] font-black uppercase era-mono"
              style={{
                backgroundColor: '#1E1B4B',
                color: '#4ADE80',
                border: '1.5px solid #4ADE80',
                boxShadow: '0 0 8px rgba(74, 222, 128, 0.45)',
              }}
            >
              {goal.status === 'completed' ? 'STAGE CLEAR' : 'QUEST UNLOCKED'}
            </span>
          </div>

          <div className="pt-3 px-1 space-y-1">
            <h3 className="text-sm font-extrabold leading-snug">{goal.title}</h3>
            {goal.notes && (
              <p
                className="text-[16px] leading-snug text-[#475569] line-clamp-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#64748B] era-mono">
              <span className="uppercase font-bold text-[#DB2777]">{categoryLabel}</span>
              <span className="font-bold text-[#0284C7]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${goal.progress}%`,
                  background: 'linear-gradient(90deg, #EC4899, #38BDF8)',
                }}
              />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 5: PASTEL SCRAPBOOK (Ref Image 5)
     ========================================================================== */
  if (universeId === 'pastel-scrapbook') {
    if (resolvedStyle === 'badge') {
      /* Circular Watercolor Milestone Sticker */
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="relative mx-auto max-w-[275px] flex flex-col items-center">
            <PushPinSvg color="#E5BD67" rim="#FFFFFF" className="absolute -top-1 left-1/2 -translate-x-1/2 z-20" />
            <div
              className="w-full aspect-square rounded-full flex flex-col items-center justify-center p-7 text-center relative"
              style={{
                background:
                  'radial-gradient(circle at 28% 28%, #FCE4EC 0%, #FFF2CC 52%, #E2F4EA 100%)',
                border: '5px solid #FFFFFF',
                boxShadow: '0 8px 22px rgba(132, 102, 76, 0.2)',
                color: '#3D312A',
              }}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C26A7B]">
                ✦ {categoryLabel} ✦
              </span>
              <h3
                className="text-2xl font-bold leading-tight mt-1 px-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.title}
              </h3>
              {goal.notes && (
                <p className="text-xs text-[#6B5A4E] line-clamp-2 mt-1 px-2">{goal.notes}</p>
              )}
              <div className="mt-2.5 w-2/3 h-1.5 rounded-full bg-white/80 overflow-hidden">
                <div className="h-full bg-[#E3869A]" style={{ width: `${goal.progress}%` }} />
              </div>
              <span className="text-[10px] era-mono font-bold text-[#9C6670] mt-1">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="w-full">{renderMilestonesDrawer()}{renderCardActions(false)}</div>
          </div>
        </article>
      );
    }

    if (resolvedStyle === 'note') {
      /* Torn Kraft Paper Note Card */
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <PushPinSvg color="#B98E5C" rim="#FFFDF7" className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-5 pt-6"
            style={{
              backgroundColor: '#EBD8BE',
              backgroundImage: 'radial-gradient(rgba(128, 92, 54, 0.08) 1px, transparent 1px)',
              backgroundSize: '10px 10px',
              border: '1.5px dashed #C7AC88',
              borderRadius: '4px',
              boxShadow: '0 7px 18px rgba(114, 86, 57, 0.2)',
              color: '#3D3026',
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B36071]">
              {categoryLabel}
            </span>
            <h3
              className="text-2xl font-bold leading-snug mt-1"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-xs leading-relaxed mt-1.5 text-[#5D4C3E]">{goal.notes}</p>
            )}
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#7A6351]">
              <span>{goal.targetDate || 'Dream Note'}</span>
              <span className="era-mono font-bold text-[#C26A7B]">{goal.progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-white/60 overflow-hidden">
              <div className="h-full bg-[#DF8296]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    const usesPaperclip = resolvedStyle === 'framed';
    const floralTapeBg = idx % 2 === 0 ? '#F9DCE2' : '#FDF0C4';
    const floralDot = idx % 2 === 0 ? '#E58A9E' : '#EAB308';
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usesPaperclip ? (
          <SilverPaperclip className="absolute -top-3 right-5 z-20 rotate-12" />
        ) : (
          /* Pastel Floral Washi Tape */
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 z-20 rounded-[2px]"
            style={{
              backgroundColor: floralTapeBg,
              backgroundImage: `radial-gradient(${floralDot} 2.2px, transparent 2.2px), radial-gradient(#86B08A 1.5px, transparent 1.5px)`,
              backgroundSize: '14px 14px, 14px 14px',
              backgroundPosition: '0 0, 7px 7px',
              border: '1px solid rgba(180, 150, 130, 0.32)',
            }}
          />
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #EAE0D2',
            borderRadius: '4px',
            boxShadow: '0 8px 22px rgba(124, 96, 72, 0.16)',
            color: '#3C322B',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#F7EFE4]`}>
            {hasValidImage ? (
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#9C8675]">
                {categoryLabel}
              </div>
            )}
          </div>

          <div className="pt-3 px-1.5 space-y-1">
            <h3
              className="text-2xl font-bold leading-tight"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p
                className="text-[16px] leading-snug text-[#6E5D50] line-clamp-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#8D7A6B]">
              <span className="uppercase tracking-wider font-semibold">{categoryLabel}</span>
              <span className="era-mono font-bold text-[#D47387]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#F3E9DD] overflow-hidden">
              <div className="h-full bg-[#E58A9E]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     PART 2 (THEMES 6–10): Cat & Mouse Chase, Alpine Chalet, Parisian Bakery, Vinyl Shop, Storybook Treehouse
     ========================================================================== */
  if (isPart2Theme(universeId)) {
    return (
      <TactileVisionCardPart2
        universeId={universeId}
        goal={goal}
        idx={idx}
        categoryLabel={categoryLabel}
        hasValidImage={hasValidImage}
        resolvedStyle={resolvedStyle}
        photoAspect={photoAspect}
        wrapperProps={wrapperProps}
        onImageError={onImageError}
        renderFloatingCornerTools={renderFloatingCornerTools}
        renderMilestonesDrawer={renderMilestonesDrawer}
        renderCardActions={renderCardActions}
      />
    );
  }

  /* ==========================================================================
     GENERIC THEME-ADAPTIVE FALLBACK
     ========================================================================== */
  const isNoteStyle = resolvedStyle === 'note' || resolvedStyle === 'badge';
  return (
    <article {...wrapperProps}>
      {renderFloatingCornerTools()}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-16 h-5 -rotate-2 rounded-[2px] z-20"
        style={{
          backgroundColor: 'var(--era-accent)',
          opacity: 0.45,
        }}
      />
      <div
        className={`relative overflow-hidden ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          border: '1px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-card)',
          boxShadow: 'var(--era-card-shadow)',
          color: 'var(--era-text-primary)',
        }}
      >
        {!isNoteStyle && (
          <div className="p-2.5 pb-0">
            <div
              className={`relative ${photoAspect} w-full overflow-hidden`}
              style={{
                borderRadius: 'calc(var(--era-radius-input) * 0.6)',
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              {hasValidImage ? (
                <img
                  src={goal.imageUrl}
                  alt={goal.title}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={onImageError}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs" style={{ color: 'var(--era-text-muted)' }}>
                  {categoryLabel}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={isNoteStyle ? 'text-2xl font-bold leading-snug' : 'text-sm font-bold era-display leading-snug'}
              style={isNoteStyle ? { fontFamily: "'Caveat', var(--era-font-display), cursive" } : undefined}
            >
              {goal.title}
            </h3>
            <span className="text-xs font-bold era-mono shrink-0" style={{ color: 'var(--era-accent)' }}>
              {goal.progress}%
            </span>
          </div>
          {goal.notes && (
            <p className="text-xs leading-relaxed line-clamp-3" style={{ color: 'var(--era-text-secondary)' }}>
              {goal.notes}
            </p>
          )}
          <div className="flex items-center justify-between text-[10px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
            <span className="uppercase">{categoryLabel}</span>
            <span>{goal.targetDate || 'Open era'}</span>
          </div>
          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--era-surface-alt)' }}
          >
            <div
              className="h-full"
              style={{
                width: `${goal.progress}%`,
                backgroundColor: goal.status === 'completed' ? 'var(--era-success)' : 'var(--era-accent)',
              }}
            />
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </div>
    </article>
  );
};
