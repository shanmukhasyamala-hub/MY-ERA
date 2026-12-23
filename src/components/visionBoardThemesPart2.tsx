import React from 'react';
import type { UniverseId, UserGoal } from '../types';
import type { VisionCardStyle } from './visionBoardThemes';

export interface VisionBoardPdfHeader {
  title: string;
  subtitle: string;
  themeName: string;
  motto: string;
}

export interface VisionBoardSurfacePart2Props {
  universeId: UniverseId;
  children: React.ReactNode;
  boardRef?: React.RefObject<HTMLDivElement | null>;
  pdfHeader?: VisionBoardPdfHeader;
  isExportingPdf?: boolean;
}

export interface TactileVisionCardPart2Props {
  universeId: UniverseId;
  goal: UserGoal;
  idx: number;
  categoryLabel: string;
  hasValidImage: boolean;
  resolvedStyle: Exclude<VisionCardStyle, 'auto'>;
  photoAspect: string;
  wrapperProps: React.HTMLAttributes<HTMLElement> & { draggable?: boolean };
  onImageError: () => void;
  renderFloatingCornerTools: () => React.ReactNode;
  renderMilestonesDrawer: () => React.ReactNode;
  renderCardActions: (darkCard?: boolean) => React.ReactNode;
}

export function isPart2Theme(universeId: UniverseId): boolean {
  return (
    universeId === 'cat-mouse-chase' ||
    universeId === 'alpine-chalet' ||
    universeId === 'parisian-bakery' ||
    universeId === 'vinyl-shop' ||
    universeId === 'storybook-treehouse'
  );
}

/* ============================================================================
   PART 2 INLINE SVG TACTILE PROPS (Standard Hex/RGBA for Crisp html2canvas PDF)
   ============================================================================ */

const CartoonPushPin: React.FC<{ color: string; className?: string }> = ({
  color,
  className = '',
}) => (
  <svg
    width="26"
    height="30"
    viewBox="0 0 28 32"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    {/* Pin needle */}
    <path d="M14 20 L11 29 L16 21 Z" fill="#64748B" stroke="#2B2118" strokeWidth="1.2" />
    {/* Pin neck */}
    <path d="M10 13 L18 13 L17 20 L11 20 Z" fill={color} stroke="#2B2118" strokeWidth="1.6" />
    {/* Pin domed head */}
    <ellipse cx="14" cy="9" rx="8.5" ry="6.5" fill={color} stroke="#2B2118" strokeWidth="1.8" />
    <ellipse cx="11.5" cy="7" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.65" />
  </svg>
);

const CheeseWedgeSticker: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="44"
    height="36"
    viewBox="0 0 48 40"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    {/* White die-cut sticker rim */}
    <path
      d="M5 24 L27 6 C35 8 42 13 44 21 L43 32 L5 34 Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="4.5"
      strokeLinejoin="round"
    />
    {/* Top face */}
    <path
      d="M7 22 L27 8 C34 10 40 14 42 20 L7 22 Z"
      fill="#FCE172"
      stroke="#3F2D1C"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Front face */}
    <path
      d="M7 22 L42 20 L41 31 L7 33 Z"
      fill="#F3BC3E"
      stroke="#3F2D1C"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Swiss holes */}
    <circle cx="16" cy="27" r="2.8" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1" />
    <circle cx="28" cy="25.5" r="3.4" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1" />
    <circle cx="36" cy="28" r="2" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1" />
    <ellipse cx="25" cy="15" rx="2.6" ry="1.5" fill="#DDA024" />
  </svg>
);

const PawPrintSticker: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <circle cx="18" cy="18" r="16" fill="#FFFFFF" />
    <ellipse cx="18" cy="22" rx="6.5" ry="5.5" fill="#6F4C38" />
    <circle cx="10.5" cy="14" r="3" fill="#6F4C38" />
    <circle cx="15.5" cy="10.5" r="3.1" fill="#6F4C38" />
    <circle cx="21" cy="10.5" r="3.1" fill="#6F4C38" />
    <circle cx="26" cy="14" r="3" fill="#6F4C38" />
  </svg>
);

const BrassThumbtack: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 22 22"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <circle cx="11" cy="12" r="8.5" fill="rgba(0,0,0,0.32)" />
    <circle cx="11" cy="11" r="8.2" fill="#B98E46" stroke="#5A3F1A" strokeWidth="1.2" />
    <circle cx="11" cy="11" r="6.4" fill="#D5B064" />
    <ellipse cx="8.5" cy="8.5" rx="2.6" ry="1.7" transform="rotate(-25 8.5 8.5)" fill="#FFF2CC" opacity="0.78" />
  </svg>
);

const AntiqueBinderClip: React.FC<{ gold?: boolean; className?: string }> = ({
  gold = false,
  className = '',
}) => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-md ${className}`}
  >
    <path
      d="M12 18 C9 8, 12 3, 18 3 C24 3, 27 8, 24 18"
      stroke={gold ? '#C8A355' : '#A98548'}
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M14.5 18 C13 11, 14.5 7, 18 7 C21.5 7, 23 11, 21.5 18"
      stroke={gold ? '#F4DFA6' : '#DFC285'}
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M8 17 H28 L30 30 H6 L8 17 Z"
      fill={gold ? '#D0AF5C' : '#94743E'}
      stroke={gold ? '#7B5F22' : '#4C3819'}
      strokeWidth="1.2"
    />
    <rect x="7" y="27" width="22" height="3.2" rx="1.2" fill="#F6E2AE" opacity="0.6" />
  </svg>
);

const WaxSealEmblem: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="40"
    height="40"
    viewBox="0 0 44 44"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-md ${className}`}
  >
    {/* Organic melted wax edge */}
    <path
      d="M22 3 C29 2 35 6 38 12 C42 17 41 26 37 32 C34 38 26 42 19 40 C12 41 6 35 4 28 C2 21 4 12 10 7 C14 4 18 3 22 3 Z"
      fill="#A87946"
      stroke="#744E28"
      strokeWidth="1.2"
    />
    <circle cx="22" cy="22" r="13.5" fill="#BE9058" stroke="#80572C" strokeWidth="1.4" />
    <circle cx="22" cy="22" r="10.2" fill="none" stroke="#E5C591" strokeWidth="1" strokeDasharray="2 2" />
    {/* Embossed Parisian star/fleur crest */}
    <path
      d="M22 14 L24 19.5 L29.5 22 L24 24.5 L22 30 L20 24.5 L14.5 22 L20 19.5 Z"
      fill="#E9CCA0"
      opacity="0.9"
    />
  </svg>
);

const MiniVinylDisc: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="46"
    height="46"
    viewBox="0 0 52 52"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-md ${className}`}
  >
    <circle cx="26" cy="26" r="24" fill="#FFFFFF" />
    <circle cx="26" cy="26" r="22" fill="#171717" />
    <circle cx="26" cy="26" r="18" fill="none" stroke="#333333" strokeWidth="0.9" />
    <circle cx="26" cy="26" r="14.5" fill="none" stroke="#3D3D3D" strokeWidth="0.8" />
    <circle cx="26" cy="26" r="11.5" fill="none" stroke="#333333" strokeWidth="0.8" />
    {/* Glossy light sheen */}
    <path d="M12 14 A19 19 0 0 1 26 7" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.22" strokeLinecap="round" />
    <path d="M40 38 A19 19 0 0 1 26 45" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.18" strokeLinecap="round" />
    {/* Coral red vinyl label */}
    <circle cx="26" cy="26" r="7.2" fill="#E05A47" />
    <circle cx="26" cy="26" r="2.2" fill="#171717" />
  </svg>
);

const GuitarPickBadge: React.FC<{ label?: string; className?: string }> = ({
  label = 'LIVE',
  className = '',
}) => (
  <svg
    width="38"
    height="42"
    viewBox="0 0 42 46"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <path
      d="M21 4 C33 4 39 11 37 22 C35 32 27 42 21 43 C15 42 7 32 5 22 C3 11 9 4 21 4 Z"
      fill="#262423"
      stroke="#EFE8D6"
      strokeWidth="2.2"
    />
    <text
      x="21"
      y="20"
      textAnchor="middle"
      fill="#EFE8D6"
      fontSize="7"
      fontWeight="800"
      fontFamily="sans-serif"
      letterSpacing="0.8"
    >
      {label}
    </text>
    <polygon
      points="21,24 22.8,28 27,28.4 23.8,31 24.8,35 21,32.8 17.2,35 18.2,31 15,28.4 19.2,28"
      fill="#FACC15"
    />
  </svg>
);

const WoodenClothespin: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="18"
    height="42"
    viewBox="0 0 20 46"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <rect x="4" y="2" width="12" height="40" rx="2.5" fill="#B88B58" stroke="#6B4B2A" strokeWidth="1.4" />
    <line x1="10" y1="3" x2="10" y2="20" stroke="#7D5833" strokeWidth="1" opacity="0.65" />
    {/* Metal coil clamp */}
    <rect x="3" y="20" width="14" height="5" rx="1.2" fill="#9CA3AF" stroke="#4B5563" strokeWidth="1" />
    <line x1="6" y1="22.5" x2="14" y2="22.5" stroke="#E5E7EB" strokeWidth="1" />
    <rect x="5" y="26" width="10" height="14" rx="1.5" fill="#C99B67" opacity="0.65" />
  </svg>
);

const WoodlandMushroomSticker: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="34"
    height="38"
    viewBox="0 0 38 42"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow ${className}`}
  >
    <path
      d="M5 20 C6 9 13 4 19 4 C25 4 32 9 33 20 L25 22 L25 36 C25 38 13 38 13 36 L13 22 Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <path
      d="M14 21 L24 21 L25 34 C25 36 13 36 13 34 Z"
      fill="#EFE3CC"
      stroke="#5C4430"
      strokeWidth="1.5"
    />
    <path
      d="M6 21 C7 10 13 6 19 6 C25 6 31 10 32 21 Z"
      fill="#C94A38"
      stroke="#5C4430"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="14" r="2.2" fill="#FAF3E3" />
    <circle cx="23" cy="12" r="2.5" fill="#FAF3E3" />
    <circle cx="26" cy="17.5" r="1.6" fill="#FAF3E3" />
  </svg>
);

/* ============================================================================
   1. PART 2 VISION BOARD SURFACES (THE REMAINING 5 THEMES)
   ============================================================================ */

export const VisionBoardSurfacePart2: React.FC<VisionBoardSurfacePart2Props> = ({
  universeId,
  children,
  boardRef,
  pdfHeader,
  isExportingPdf = false,
}) => {
  // --- 6. THE CAT & MOUSE CHASE (Ref Image 1) ---
  if (universeId === 'cat-mouse-chase') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#F2E2BD',
          backgroundImage:
            'radial-gradient(rgba(116, 86, 48, 0.12) 1px, transparent 1px), radial-gradient(circle at 50% 45%, rgba(255, 250, 236, 0.55), rgba(226, 200, 148, 0.45))',
          backgroundSize: '20px 20px, 100% 100%',
          border: '2.5px solid #4A3828',
          borderRadius: '14px',
          boxShadow: 'inset 0 0 36px rgba(133, 98, 52, 0.2), 0 10px 26px rgba(74, 56, 40, 0.14)',
        }}
      >
        {/* Playful Retro Cartoon Sketchboard Accents: Ink splatters, Mouse-Hole, Motion Doodles */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Vintage ink splatters bottom-left */}
          <g fill="#4A3828" opacity="0.22">
            <circle cx="32" cy="642" r="18" />
            <circle cx="58" cy="624" r="5" />
            <circle cx="18" cy="672" r="6" />
            <circle cx="56" cy="675" r="4" />
            <circle cx="1175" cy="540" r="14" />
            <circle cx="1148" cy="560" r="4" />
            <circle cx="1152" cy="512" r="3.5" />
          </g>
          {/* Cartoon motion doodle dashes */}
          <g stroke="#4A3828" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.32">
            <path d="M52 28 L66 56 M76 24 L82 48 M34 46 L52 64" />
            <path d="M620 555 Q645 580 672 565" />
            <path d="M664 560 L674 565 L667 575" />
            <path d="M775 690 C795 675 815 688 806 704 C798 716 785 708 794 696 C808 680 832 686 846 702" />
          </g>
          {/* Classic cartoon Mouse Hole in bottom-right corner */}
          <g transform="translate(1118, 678)">
            <path
              d="M0 82 V34 C0 10 18 0 32 0 C46 0 64 10 64 34 V82 Z"
              fill="#3B2C1E"
              stroke="#241910"
              strokeWidth="2.5"
            />
            <path
              d="M8 82 V38 C8 20 20 12 32 12 C44 12 56 20 56 38 V82 Z"
              fill="#22170E"
            />
            <path d="M-12 80 L-2 72 M70 68 L82 60" stroke="#4A3828" strokeWidth="1.8" opacity="0.45" />
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FFFDF4] px-5 py-3.5 rounded-lg border-2 border-[#4A3828] shadow-[4px_4px_0px_#4A3828]">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#D94236]">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2 className="text-xl font-black text-[#2B2118]">{pdfHeader.title}</h2>
              <p className="text-xs font-semibold text-[#6B543E]">{pdfHeader.subtitle}</p>
            </div>
            <p
              className="text-base font-bold text-[#4A3828] text-right max-w-xs"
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

  // --- 7. GRAND ALPINE CHALET (Ref Image 2) ---
  if (universeId === 'alpine-chalet') {
    return (
      <div
        ref={boardRef}
        className="relative p-2.5 sm:p-3.5"
        style={{
          backgroundColor: '#5B3822',
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(35, 19, 10, 0.22) 0px, rgba(35, 19, 10, 0.22) 2px, transparent 2px, transparent 28px)',
          border: '3px solid #3C2314',
          borderRadius: '14px',
          boxShadow: 'inset 0 0 18px rgba(0, 0, 0, 0.45), 0 14px 32px rgba(25, 14, 7, 0.34)',
        }}
      >
        {/* Corner Antique Brass Frame Studs */}
        <BrassThumbtack size={16} className="absolute top-2.5 left-2.5 z-20" />
        <BrassThumbtack size={16} className="absolute top-2.5 right-2.5 z-20" />
        <BrassThumbtack size={16} className="absolute bottom-2.5 left-2.5 z-20" />
        <BrassThumbtack size={16} className="absolute bottom-2.5 right-2.5 z-20" />

        {/* Inner Dark Walnut Wood + Tartan Plaid Linen Lodge Board */}
        <div
          className="relative overflow-hidden p-5 sm:p-7"
          style={{
            backgroundColor: '#482F1E',
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(140, 32, 32, 0.22) 0px, rgba(140, 32, 32, 0.22) 14px, transparent 14px, transparent 58px, rgba(34, 72, 48, 0.28) 58px, rgba(34, 72, 48, 0.28) 82px, transparent 82px, transparent 106px), repeating-linear-gradient(0deg, rgba(140, 32, 32, 0.18) 0px, rgba(140, 32, 32, 0.18) 12px, transparent 12px, transparent 56px, rgba(34, 72, 48, 0.24) 56px, rgba(34, 72, 48, 0.24) 80px, transparent 80px, transparent 104px), repeating-linear-gradient(90deg, rgba(226, 185, 112, 0.08) 0px, rgba(226, 185, 112, 0.08) 1px, transparent 1px, transparent 53px), linear-gradient(135deg, #563723 0%, #3E2617 55%, #4C301E 100%)',
            borderRadius: '8px',
            border: '2px solid #2E1A0E',
            boxShadow: 'inset 0 0 42px rgba(15, 8, 4, 0.55)',
          }}
        >
          {/* Alpine Props: Jute Twine Bow bottom-left + Pine-Cone & Spruce Cluster bottom-right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 760"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            {/* Rustic twine loops bottom-left */}
            <g transform="translate(24, 520)" opacity="0.82" fill="none" stroke="#C9A87C" strokeWidth="3.2" strokeLinecap="round">
              <path d="M10 42 Q82 18 165 8" />
              <path d="M18 68 Q94 40 162 28" />
              <path d="M35 88 Q85 45 140 12" />
              <path d="M22 108 L85 46 L146 66" />
              <circle cx="84" cy="46" r="6" fill="#B28E60" stroke="#7A5A35" strokeWidth="1.5" />
            </g>
            {/* Pine-cone & Spruce Sticker bottom-right */}
            <g transform="translate(1055, 610)" opacity="0.92">
              {/* White sticker backing */}
              <ellipse cx="64" cy="64" rx="52" ry="44" fill="#F8F3E8" opacity="0.92" />
              {/* Spruce pine needles */}
              <g stroke="#2F593A" strokeWidth="2.8" strokeLinecap="round">
                <line x1="64" y1="64" x2="108" y2="54" />
                <line x1="80" y1="60" x2="94" y2="44" />
                <line x1="86" y1="59" x2="102" y2="68" />
                <line x1="94" y1="57" x2="106" y2="46" />
                <line x1="64" y1="64" x2="96" y2="88" />
                <line x1="78" y1="74" x2="96" y2="74" />
                <line x1="84" y1="79" x2="88" y2="95" />
              </g>
              {/* Pine cone 1 */}
              <ellipse cx="44" cy="70" rx="18" ry="23" transform="rotate(-14 44 70)" fill="#6C4327" stroke="#3D2212" strokeWidth="1.6" />
              <path d="M32 62 Q44 70 56 58 M30 72 Q44 80 58 68 M34 82 Q44 88 55 78" stroke="#A6764E" strokeWidth="1.8" fill="none" />
              {/* Pine cone 2 */}
              <ellipse cx="78" cy="42" rx="14" ry="18" transform="rotate(24 78 42)" fill="#7A4C2C" stroke="#3D2212" strokeWidth="1.6" />
              <path d="M68 38 Q78 44 88 34 M68 46 Q78 52 88 43" stroke="#B68559" strokeWidth="1.5" fill="none" />
            </g>
          </svg>

          {isExportingPdf && pdfHeader && (
            <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#F5ECD9] px-5 py-3.5 rounded-md border-2 border-[#7C5733] shadow-md">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8F4E29]">
                  MY ERA · {pdfHeader.themeName}
                </p>
                <h2 className="text-xl font-bold text-[#2D1D12]" style={{ fontFamily: 'Georgia, serif' }}>
                  {pdfHeader.title}
                </h2>
                <p className="text-xs text-[#614732]">{pdfHeader.subtitle}</p>
              </div>
              <p className="text-xs italic text-[#5B3D24] text-right max-w-xs" style={{ fontFamily: 'Georgia, serif' }}>
                “{pdfHeader.motto}”
              </p>
            </div>
          )}

          <div className="relative z-10">{children}</div>
        </div>
      </div>
    );
  }

  // --- 8. PARISIAN CORNER BAKERY (Ref Image 3) ---
  if (universeId === 'parisian-bakery') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#EAE3D3',
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(162, 146, 122, 0.12) 0px, rgba(162, 146, 122, 0.12) 1px, transparent 1px, transparent 5px), repeating-linear-gradient(90deg, rgba(162, 146, 122, 0.12) 0px, rgba(162, 146, 122, 0.12) 1px, transparent 1px, transparent 5px), radial-gradient(circle at 20% 20%, rgba(255, 252, 245, 0.5), transparent 55%)',
          border: '1.5px solid #CCC1AD',
          borderRadius: '18px',
          boxShadow: 'inset 0 0 36px rgba(139, 121, 96, 0.14), 0 10px 26px rgba(96, 79, 58, 0.1)',
        }}
      >
        {/* Subtle Watercolor Coffee Ring + Pressed Lavender Sprig Accents */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Faint Café Coffee Ring Stain */}
          <circle cx="670" cy="450" r="46" fill="none" stroke="#B68B64" strokeWidth="6" opacity="0.22" />
          <circle cx="674" cy="448" r="44" fill="none" stroke="#9C714B" strokeWidth="2" opacity="0.18" />
          {/* Pressed Lavender Sprig Sticker */}
          <g transform="translate(382, 300) rotate(12)" opacity="0.86">
            <path d="M22 150 Q26 90 30 22" stroke="#6F8962" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <ellipse cx="14" cy="116" rx="10" ry="3.5" transform="rotate(-32 14 116)" fill="#849F75" />
            <ellipse cx="34" cy="108" rx="10" ry="3.5" transform="rotate(30 34 108)" fill="#849F75" />
            {[28, 42, 56, 70, 84].map((cy, i) => (
              <g key={cy}>
                <ellipse cx={24 - (i % 2) * 2} cy={cy} rx="5" ry="7.5" fill="#9E84B8" stroke="#FFFFFF" strokeWidth="1" />
                <ellipse cx={33 + (i % 2) * 2} cy={cy + 4} rx="5" ry="7.5" fill="#8D73A9" stroke="#FFFFFF" strokeWidth="1" />
              </g>
            ))}
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FBF8F1] px-5 py-3.5 rounded-xl border border-[#D8CBB8]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B37A7E]">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2
                className="text-xl font-bold italic text-[#423228]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {pdfHeader.title}
              </h2>
              <p className="text-xs text-[#7D6B5D]">{pdfHeader.subtitle}</p>
            </div>
            <p
              className="text-sm italic text-[#7B5E4D] text-right max-w-xs"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 9. VINYL RECORD SHOP (Ref Image 4) ---
  if (universeId === 'vinyl-shop') {
    return (
      <div
        ref={boardRef}
        className="relative overflow-hidden p-5 sm:p-8"
        style={{
          backgroundColor: '#B88450',
          backgroundImage:
            'radial-gradient(rgba(74, 42, 16, 0.28) 1.3px, transparent 1.3px), radial-gradient(rgba(255, 232, 196, 0.24) 1px, transparent 1px), linear-gradient(140deg, #C28E59 0%, #A97542 55%, #B8834E 100%)',
          backgroundSize: '11px 11px, 19px 19px, 100% 100%',
          backgroundPosition: '0 0, 5px 6px, 0 0',
          border: '3px solid #6E4927',
          borderRadius: '14px',
          boxShadow: 'inset 0 0 42px rgba(56, 30, 10, 0.34), 0 12px 28px rgba(40, 22, 8, 0.24)',
        }}
      >
        {/* Layered Vintage Concert Posters Peeking From Corners */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 760"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          {/* Vintage Coral & Charcoal Concert Poster (bottom-left) */}
          <g transform="translate(-8, 495) rotate(-4)" opacity="0.92">
            <rect x="0" y="0" width="215" height="275" fill="#231F20" stroke="#EFE6D2" strokeWidth="4" />
            <text x="16" y="42" fill="#E3644B" fontSize="26" fontWeight="900" fontFamily="sans-serif">
              CONCERT
            </text>
            <text x="16" y="70" fill="#E3644B" fontSize="26" fontWeight="900" fontFamily="sans-serif">
              POSTERS
            </text>
            <rect x="16" y="84" width="120" height="106" fill="#3B2B26" />
            <circle cx="76" cy="126" r="22" fill="#E3644B" opacity="0.7" />
            <text x="16" y="218" fill="#F3E9D2" fontSize="18" fontWeight="900" fontFamily="sans-serif">
              LIVE MUSIC
            </text>
            <text x="16" y="238" fill="#C4B69F" fontSize="9" fontFamily="monospace">
              VINYL SESSIONS · NIGHTLY
            </text>
          </g>

          {/* Vintage Indie Show Poster (top-right) */}
          <g transform="translate(1005, -10) rotate(3)" opacity="0.9">
            <rect x="0" y="0" width="215" height="295" fill="#272A2E" stroke="#E5DEC9" strokeWidth="3.5" />
            <text x="16" y="40" fill="#E7C983" fontSize="19" fontWeight="900" fontFamily="sans-serif">
              ANALOG SESSIONS
            </text>
            <text x="16" y="62" fill="#E7C983" fontSize="13" fontWeight="700" fontFamily="monospace">
              HI-FI RECORD SHOP
            </text>
            <rect x="16" y="78" width="160" height="130" fill="#3B4249" />
            <circle cx="96" cy="142" r="38" fill="#171717" />
            <circle cx="96" cy="142" r="14" fill="#E05A47" />
            <text x="16" y="236" fill="#F3E9D2" fontSize="14" fontWeight="800" fontFamily="sans-serif">
              33⅓ RPM · STEREO
            </text>
          </g>
        </svg>

        {isExportingPdf && pdfHeader && (
          <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#1E1C1A] px-5 py-3.5 rounded-lg border-2 border-[#E3BE59] text-[#F8F3E6]">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#E05A47] era-mono">
                MY ERA · {pdfHeader.themeName}
              </p>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#FAF4E4]">
                {pdfHeader.title}
              </h2>
              <p className="text-xs text-[#D3C7B0]">{pdfHeader.subtitle}</p>
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#E3BE59] text-right max-w-xs">
              “{pdfHeader.motto}”
            </p>
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // --- 10. STORYBOOK TREEHOUSE (Ref Image 5) ---
  return (
    <div
      ref={boardRef}
      className="relative overflow-hidden p-5 sm:p-8"
      style={{
        backgroundColor: '#D6CEB8',
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(130, 118, 92, 0.14) 0px, rgba(130, 118, 92, 0.14) 1px, transparent 1px, transparent 5px), repeating-linear-gradient(90deg, rgba(130, 118, 92, 0.14) 0px, rgba(130, 118, 92, 0.14) 1px, transparent 1px, transparent 5px), linear-gradient(90deg, #E8DEC7 0%, #D9CFB8 26%, #7C5C42 27%, #6D4E37 46%, #856348 53%, #C8C6A7 55%, #D3CCB5 100%)',
        border: '2px solid #8E795E',
        borderRadius: '16px',
        boxShadow: 'inset 0 0 42px rgba(74, 59, 36, 0.24), 0 12px 28px rgba(58, 45, 29, 0.16)',
      }}
    >
      {/* Woodland Tree-Bark Grain, Mossy Watercolor Edges, Draped Jute Twine, Vines & Pressed Flowers */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 760"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        {/* Vertical rustic wood-bark grain lines down the center-left trunk */}
        <g stroke="#4E3522" strokeWidth="2.5" fill="none" opacity="0.38">
          <path d="M350 0 Q338 180 356 380 T344 760" />
          <path d="M402 0 Q416 210 396 420 T410 760" />
          <path d="M460 0 Q445 190 468 390 T454 760" />
          <path d="M525 0 Q540 160 518 370 T530 760" />
          <path d="M585 0 Q574 220 594 450 T580 760" />
        </g>
        {/* Soft sage watercolor moss washes */}
        <ellipse cx="760" cy="40" rx="220" ry="70" fill="#7C9463" opacity="0.24" />
        <ellipse cx="1140" cy="240" rx="140" ry="180" fill="#7D9465" opacity="0.22" />
        <ellipse cx="950" cy="730" rx="260" ry="85" fill="#799060" opacity="0.26" />
        <ellipse cx="640" cy="480" rx="110" ry="120" fill="#7D9564" opacity="0.2" />
        {/* Draped Jute Twine String across the top left */}
        <path
          d="M0 78 Q190 128 380 74 Q540 36 690 82"
          fill="none"
          stroke="#96744C"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M0 76 Q190 126 380 72 Q540 34 690 80"
          fill="none"
          stroke="#D7BD95"
          strokeWidth="1.4"
          strokeDasharray="5 4"
        />
        {/* Botanical Vine Branch top-right */}
        <g transform="translate(880, 12)" opacity="0.72">
          <path d="M320 0 Q220 40 110 95" stroke="#5F7549" strokeWidth="3" fill="none" />
          <ellipse cx="240" cy="22" rx="16" ry="8" transform="rotate(-24 240 22)" fill="#89A16E" />
          <ellipse cx="205" cy="54" rx="15" ry="7.5" transform="rotate(28 205 54)" fill="#7A9361" />
          <ellipse cx="155" cy="68" rx="14" ry="7" transform="rotate(-18 155 68)" fill="#8FA774" />
          <ellipse cx="122" cy="94" rx="13" ry="6.5" transform="rotate(22 122 94)" fill="#7A9361" />
        </g>
        {/* Pressed Chamomile Flowers & Fern bottom-left */}
        <g transform="translate(18, 560)" opacity="0.85">
          <path d="M25 180 Q50 110 95 45" stroke="#5A7246" strokeWidth="3.2" fill="none" />
          <ellipse cx="42" cy="128" rx="16" ry="7" transform="rotate(-35 42 128)" fill="#7E9764" />
          <ellipse cx="70" cy="108" rx="15" ry="6.5" transform="rotate(25 70 108)" fill="#8EA774" />
          <ellipse cx="64" cy="78" rx="14" ry="6" transform="rotate(-30 64 78)" fill="#7A9261" />
          {/* Pressed cream flower */}
          <g transform="translate(168, 128)">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-14"
                rx="7"
                ry="12"
                transform={`rotate(${deg})`}
                fill="#EED9A8"
                stroke="#C5A96E"
                strokeWidth="1"
              />
            ))}
            <circle cx="0" cy="0" r="6.5" fill="#B58547" />
          </g>
        </g>
      </svg>

      {isExportingPdf && pdfHeader && (
        <div className="relative z-20 mb-5 flex items-center justify-between gap-4 bg-[#FAF4E4] px-5 py-3.5 rounded-xl border border-[#B9A481] shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#637B4E]">
              MY ERA · {pdfHeader.themeName}
            </p>
            <h2
              className="text-xl font-bold text-[#3D2E20]"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {pdfHeader.title}
            </h2>
            <p className="text-xs text-[#6E5D4B]">{pdfHeader.subtitle}</p>
          </div>
          <p
            className="text-base text-[#5D6F4B] text-right max-w-xs"
            style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
          >
            “{pdfHeader.motto}”
          </p>
        </div>
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
};

/* ============================================================================
   2. PART 2 TACTILE VISION BOARD CARDS (THE REMAINING 5 THEMES)
   ============================================================================ */

export const TactileVisionCardPart2: React.FC<TactileVisionCardPart2Props> = ({
  universeId,
  goal,
  idx,
  categoryLabel,
  hasValidImage,
  resolvedStyle,
  photoAspect,
  wrapperProps,
  onImageError,
  renderFloatingCornerTools,
  renderMilestonesDrawer,
  renderCardActions,
}) => {
  /* ==========================================================================
     THEME 6: THE CAT & MOUSE CHASE (Ref Image 1)
     ========================================================================== */
  if (universeId === 'cat-mouse-chase') {
    const pinColors = ['#D94236', '#3B82C4', '#EAB308'];
    const pinColor = pinColors[idx % pinColors.length];

    // Badge: Swiss Cheese Wheel Milestone Sticker
    if (resolvedStyle === 'badge') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="flex flex-col items-center">
            <div
              className="relative w-56 h-56 rounded-full flex flex-col items-center justify-center text-center p-6"
              style={{
                background: 'radial-gradient(circle at 38% 32%, #FCE078 0%, #F4C346 65%, #DDA028 100%)',
                border: '6px solid #FFFFFF',
                boxShadow: '0 8px 20px rgba(74, 56, 40, 0.24), inset 0 0 0 2.5px #4A3828',
                color: '#2B2118',
              }}
            >
              {/* Swiss Cheese Holes */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-5 left-9 w-5 h-5 rounded-full"
                style={{ backgroundColor: '#D49420', border: '1.5px solid #6E4A16', opacity: 0.72 }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-7 right-7 w-7 h-7 rounded-full"
                style={{ backgroundColor: '#F2E2BD', border: '2px solid #4A3828' }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 left-10 w-4 h-4 rounded-full"
                style={{ backgroundColor: '#D49420', border: '1.5px solid #6E4A16', opacity: 0.68 }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-8 right-10 w-6 h-4 rounded-full"
                style={{ backgroundColor: '#D49420', border: '1.5px solid #6E4A16', opacity: 0.65 }}
              />

              <span className="relative z-10 text-[10px] font-black uppercase tracking-wider text-[#7A4B12]">
                {categoryLabel}
              </span>
              <h3 className="relative z-10 text-lg font-black leading-tight mt-1 line-clamp-2">
                {goal.title}
              </h3>
              {goal.notes && (
                <p className="relative z-10 text-[11px] font-semibold mt-1 text-[#5A3E1B] line-clamp-2">
                  {goal.notes}
                </p>
              )}
              <span
                className="relative z-10 mt-2 px-2.5 py-0.5 text-[11px] font-black era-mono rounded-full"
                style={{
                  backgroundColor: '#FFFDF5',
                  color: '#2B2118',
                  border: '1.8px solid #4A3828',
                }}
              >
                {goal.progress}%
              </span>
            </div>
            <div className="w-full max-w-[260px]">
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </div>
        </article>
      );
    }

    // Note: Torn Spiral-Notebook Sketch Page OR Speech-Bubble Affirmation Note
    if (resolvedStyle === 'note') {
      const isSpeechBubble = idx % 2 === 1;
      if (isSpeechBubble) {
        return (
          <article {...wrapperProps}>
            {renderFloatingCornerTools()}
            {/* Translucent tape strip at top-left & top-right */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-4 w-14 h-4 -rotate-12 z-20"
              style={{
                backgroundColor: 'rgba(255, 250, 234, 0.8)',
                border: '1px solid rgba(74, 56, 40, 0.35)',
              }}
            />
            <div
              className="relative p-5 pt-6 space-y-2.5"
              style={{
                backgroundColor: '#FFFDF6',
                border: '2.5px solid #3A2B1D',
                borderRadius: '10px',
                boxShadow: '4px 5px 0px rgba(74, 56, 40, 0.22)',
                color: '#2B2118',
              }}
            >
              {/* Speech Bubble Pointer Tail */}
              <svg
                width="26"
                height="18"
                viewBox="0 0 26 18"
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[17px] left-7"
              >
                <path d="M2 0 L12 16 L22 0 Z" fill="#FFFDF6" stroke="#3A2B1D" strokeWidth="2.4" />
                <line x1="3" y1="0" x2="21" y2="0" stroke="#FFFDF6" strokeWidth="3.5" />
              </svg>

              <p className="text-[10px] font-black uppercase tracking-widest text-[#D94236]">
                {categoryLabel}
              </p>
              <h3 className="text-xl font-black uppercase tracking-tight leading-snug">
                {goal.title}
              </h3>
              {goal.notes && (
                <p className="text-xs font-semibold leading-relaxed text-[#524030]">
                  {goal.notes}
                </p>
              )}
              <div className="flex items-center justify-between text-[11px] font-bold era-mono pt-1 text-[#6A543E]">
                <span>{goal.targetDate || 'Keep chasing!'}</span>
                <span className="text-[#D94236]">{goal.progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#EFE2C4] border border-[#4A3828]/40 overflow-hidden">
                <div className="h-full bg-[#EAB308]" style={{ width: `${goal.progress}%` }} />
              </div>
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </article>
        );
      }

      // Torn Spiral-Notebook Sketch Card with Blue Pushpin & Gold Grand Prize Ribbon
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <CartoonPushPin color="#3B82C4" className="absolute -top-1 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-5 pl-9 pt-7 space-y-2.5 overflow-hidden"
            style={{
              backgroundColor: '#FFFDF7',
              backgroundImage:
                'repeating-linear-gradient(transparent, transparent 23px, rgba(147, 179, 209, 0.28) 24px)',
              border: '2px solid #3F2F21',
              borderRadius: '4px 6px 14px 4px',
              boxShadow: '4px 6px 0px rgba(74, 56, 40, 0.2)',
              color: '#2B2118',
            }}
          >
            {/* Left spiral-notebook punch holes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 bottom-4 left-2.5 flex flex-col justify-between"
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className="w-3 h-2.5 rounded-full block"
                  style={{
                    backgroundColor: '#F2E2BD',
                    border: '1.4px solid #4A3828',
                  }}
                />
              ))}
            </div>

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#3B82C4]">
                  Master Plan · {categoryLabel}
                </p>
                <h3 className="text-xl font-black leading-snug mt-0.5">{goal.title}</h3>
              </div>
              {/* Gold Grand Prize Rosette */}
              <div
                aria-hidden="true"
                className="shrink-0 w-12 h-12 rounded-full flex flex-col items-center justify-center text-[7px] font-black uppercase leading-tight text-center"
                style={{
                  backgroundColor: '#F5C443',
                  border: '2px solid #4A3828',
                  color: '#3A2612',
                }}
              >
                <span>GRAND</span>
                <span>PRIZE</span>
              </div>
            </div>

            {goal.notes && (
              <p className="text-xs font-medium leading-relaxed text-[#4E3C2B]">{goal.notes}</p>
            )}

            <div className="flex items-center justify-between text-[11px] font-bold era-mono pt-1 text-[#6C5640]">
              <span>{goal.targetDate || 'In the works'}</span>
              <span className="text-[#D94236]">{goal.progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#EFE2C4] border border-[#4A3828]/40 overflow-hidden">
              <div className="h-full bg-[#3B82C4]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Framed: Vintage Cartoon Airmail Postcard
    if (resolvedStyle === 'framed') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <CartoonPushPin color="#EAB308" className="absolute -top-1 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="p-2"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #D9534F 0px, #D9534F 10px, #FFFDF5 10px, #FFFDF5 18px, #4B83B8 18px, #4B83B8 28px, #FFFDF5 28px, #FFFDF5 36px)',
              border: '2px solid #3E2D1F',
              borderRadius: '6px',
              boxShadow: '4px 6px 0px rgba(74, 56, 40, 0.22)',
            }}
          >
            <div className="bg-[#FAF2DE] p-3 space-y-2.5 text-[#2B2118] border border-[#4A3828]/30">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#4B83B8]">
                    Postcard · {categoryLabel}
                  </p>
                  <h3 className="text-lg font-black leading-tight">{goal.title}</h3>
                </div>
                {/* Airplane postage stamp */}
                <div
                  aria-hidden="true"
                  className="shrink-0 w-10 h-11 flex items-center justify-center text-sm font-bold"
                  style={{
                    backgroundColor: '#DCE8F2',
                    border: '2px dashed #4B83B8',
                    color: '#2B4C6F',
                  }}
                >
                  ✈
                </div>
              </div>

              {hasValidImage && (
                <div className={`relative ${photoAspect} w-full overflow-hidden border-2 border-[#3E2D1F] bg-[#EFE2C4]`}>
                  <img
                    src={goal.imageUrl}
                    alt={goal.title}
                    crossOrigin="anonymous"
                    referrerPolicy="no-referrer"
                    onError={onImageError}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {goal.notes && (
                <p className="text-xs leading-snug text-[#4E3C2B] line-clamp-2">{goal.notes}</p>
              )}

              <div className="flex items-center justify-between text-[10px] font-bold era-mono text-[#6A543E]">
                <span>{goal.targetDate || 'Air Mail'}</span>
                <span className="text-[#D94236]">{goal.progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#E7D8B6] overflow-hidden">
                <div className="h-full bg-[#D9534F]" style={{ width: `${goal.progress}%` }} />
              </div>
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </div>
        </article>
      );
    }

    // Polaroid: Cartoon Sketchboard Polaroid with Striped/Dotted Tape + Pushpin + Cheese/Paw Sticker
    const usePolkaTape = idx % 2 === 1;
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usePolkaTape ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-20 h-6 -rotate-1 z-20"
            style={{
              backgroundColor: '#F6C94E',
              backgroundImage: 'radial-gradient(#FFFFFF 2px, transparent 2px)',
              backgroundSize: '9px 9px',
              border: '1.5px solid #4A3828',
            }}
          />
        ) : (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-2 w-14 h-5 -rotate-[32deg] z-20"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(45deg, #E88342 0px, #E88342 5px, #FFFDF5 5px, #FFFDF5 10px)',
                border: '1.4px solid #4A3828',
              }}
            />
            <CartoonPushPin color={pinColor} className="absolute -top-1 left-1/2 -translate-x-1/2 z-20" />
          </>
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FFFDF7',
            border: '2px solid #3D2D1E',
            borderRadius: '4px',
            boxShadow: '4px 6px 0px rgba(74, 56, 40, 0.22)',
            color: '#2B2118',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden border-[1.8px] border-[#3D2D1E] bg-[#EFE2C4]`}>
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
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#6A543E]">
                {categoryLabel}
              </div>
            )}
          </div>

          {usePolkaTape ? (
            <CheeseWedgeSticker className="absolute -right-2.5 top-8 z-20" />
          ) : (
            <PawPrintSticker className="absolute -right-2 bottom-16 z-20" />
          )}

          <div className="pt-3 px-1 space-y-1">
            <h3
              className="text-2xl font-bold leading-tight"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-xs leading-snug text-[#5A4735] line-clamp-2">{goal.notes}</p>
            )}
            <div className="flex items-center justify-between text-[10px] font-bold pt-1 text-[#7A624B]">
              <span className="uppercase">{categoryLabel}</span>
              <span className="era-mono text-[#D94236]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE2C4] overflow-hidden">
              <div className="h-full bg-[#E88342]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 7: GRAND ALPINE CHALET (Ref Image 2)
     ========================================================================== */
  if (universeId === 'alpine-chalet') {
    // Badge: Stitched Circular Saddle-Leather Basecamp Medallion
    if (resolvedStyle === 'badge') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="flex flex-col items-center">
            <div
              className="relative w-56 h-56 rounded-full flex flex-col items-center justify-center text-center p-6"
              style={{
                background: 'radial-gradient(circle at 38% 30%, #A96236 0%, #864824 68%, #633317 100%)',
                border: '3px solid #4A2410',
                boxShadow: '0 10px 24px rgba(15, 8, 4, 0.45), inset 0 2px 6px rgba(255, 224, 180, 0.25)',
                color: '#F7E7CE',
              }}
            >
              {/* Saddle-stitch inner perimeter ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 rounded-full"
                style={{ border: '2px dashed rgba(242, 214, 170, 0.72)' }}
              />
              <span className="text-[11px] tracking-[0.28em] text-[#E6C080]">★ ★ ★</span>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E6C79C] mt-1">
                {categoryLabel}
              </span>
              <h3
                className="text-lg font-bold leading-tight mt-1 line-clamp-2"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {goal.title}
              </h3>
              <span className="mt-1.5 px-2.5 py-0.5 text-[11px] font-bold era-mono rounded bg-[#562B13] text-[#F4D9A6] border border-[#D4A76A]/50">
                {goal.progress}%
              </span>
              <span className="text-[11px] tracking-[0.28em] text-[#E6C080] mt-1.5">★ ★ ★</span>
            </div>
            <div className="w-full max-w-[260px]">
              {renderMilestonesDrawer()}
              {renderCardActions(true)}
            </div>
          </div>
        </article>
      );
    }

    // Note: Deckle-Edge Kraft Paper Expedition Brief with Antique Brass Binder Clip & Ascent Patch
    if (resolvedStyle === 'note') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <AntiqueBinderClip className="absolute -top-2 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-5 pt-7 space-y-2.5"
            style={{
              backgroundColor: '#D6BF9A',
              backgroundImage:
                'radial-gradient(rgba(96, 62, 30, 0.1) 1px, transparent 1px), linear-gradient(180deg, #DCC7A5 0%, #CDB289 100%)',
              backgroundSize: '14px 14px, 100% 100%',
              border: '1.5px solid #96774E',
              borderRadius: '4px',
              boxShadow: '0 10px 24px rgba(15, 8, 4, 0.36)',
              color: '#2F1F12',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#7C3A1D]">
                  Expedition · {categoryLabel}
                </p>
                <h3
                  className="text-xl font-bold leading-snug mt-0.5"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {goal.title}
                </h3>
              </div>
              {/* Alpine Ascent Crest Badge */}
              <div
                aria-hidden="true"
                className="shrink-0 px-2 py-1.5 text-center rounded border-2 border-[#E7D8BE]"
                style={{ backgroundColor: '#2B3F4A', color: '#F5E8CE' }}
              >
                <div className="text-xs leading-none">▲</div>
                <div className="text-[7px] font-black uppercase tracking-wider mt-0.5">ASCENT</div>
              </div>
            </div>

            {goal.notes && (
              <p
                className="text-base leading-snug text-[#46301D]"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}

            <div className="flex items-center justify-between text-[11px] font-semibold era-mono pt-1 text-[#5E432A]">
              <span>{goal.targetDate || 'Basecamp Log'}</span>
              <span className="text-[#8F3520] font-bold">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#BFA379] overflow-hidden">
              <div className="h-full bg-[#8F4E29]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Framed: Topographic Expedition Map Postcard
    if (resolvedStyle === 'framed') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <BrassThumbtack size={20} className="absolute top-0 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-3.5 pt-5 space-y-2.5 overflow-hidden"
            style={{
              backgroundColor: '#EFE6D2',
              backgroundImage:
                'radial-gradient(ellipse at 20% 25%, transparent 28%, rgba(124, 114, 86, 0.14) 29%, transparent 31%), radial-gradient(ellipse at 75% 65%, transparent 34%, rgba(124, 114, 86, 0.14) 35%, transparent 37%)',
              border: '1.5px solid #B7A585',
              borderRadius: '4px',
              boxShadow: '0 10px 24px rgba(15, 8, 4, 0.36)',
              color: '#2B2118',
            }}
          >
            {hasValidImage && (
              <div className={`relative ${photoAspect} w-full overflow-hidden border border-[#A89677] bg-[#DDD2BC]`}>
                <img
                  src={goal.imageUrl}
                  alt={goal.title}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={onImageError}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#516A4C]">
                Topo Route · {categoryLabel}
              </p>
              <h3
                className="text-lg font-bold leading-snug"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {goal.title}
              </h3>
              {goal.notes && (
                <p className="text-xs leading-snug text-[#544332] line-clamp-2">{goal.notes}</p>
              )}
              <div className="flex items-center justify-between text-[10px] era-mono pt-1 text-[#6C5944]">
                <span>{goal.targetDate || 'Alpine Trail'}</span>
                <span className="font-bold text-[#8F3520]">{goal.progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#DCD0B8] overflow-hidden">
                <div className="h-full bg-[#3A6345]" style={{ width: `${goal.progress}%` }} />
              </div>
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Polaroid: Red-and-Black Buffalo Plaid Tape + Brass Thumbtack + Compass Stamp
    const usePlaidTape = idx % 2 === 0;
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usePlaidTape ? (
          <div className="pointer-events-none absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center">
            <span
              className="block w-24 h-6 -rotate-2 shadow-sm"
              style={{
                backgroundColor: '#991B1B',
                backgroundImage:
                  'repeating-linear-gradient(90deg, rgba(15, 10, 10, 0.72) 0px, rgba(15, 10, 10, 0.72) 8px, transparent 8px, transparent 16px), repeating-linear-gradient(0deg, rgba(15, 10, 10, 0.62) 0px, rgba(15, 10, 10, 0.62) 8px, transparent 8px, transparent 16px)',
              }}
            />
            <BrassThumbtack size={18} className="absolute" />
          </div>
        ) : (
          <>
            <BrassThumbtack size={17} className="absolute top-3.5 left-3 z-20" />
            <BrassThumbtack size={17} className="absolute top-3.5 right-3 z-20" />
          </>
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#F9F5EB',
            border: '1px solid #DFD3BE',
            borderRadius: '3px',
            boxShadow: '0 10px 26px rgba(15, 8, 4, 0.42)',
            color: '#2C2016',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#E5DCCB]`}>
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
              <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#6F5C49]">
                {categoryLabel}
              </div>
            )}
            {/* Subtle Compass Rose Stamp Overlay bottom-right */}
            <svg
              width="34"
              height="34"
              viewBox="0 0 36 36"
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 opacity-65"
            >
              <circle cx="18" cy="18" r="14" fill="rgba(249,245,235,0.55)" stroke="#5A422B" strokeWidth="1.2" />
              <path d="M18 5 L20.5 15.5 L31 18 L20.5 20.5 L18 31 L15.5 20.5 L5 18 L15.5 15.5 Z" fill="#5A422B" />
            </svg>
          </div>

          <div className="pt-3 px-1.5 space-y-1">
            <h3
              className="text-xl font-bold leading-tight"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-xs leading-snug text-[#5D4936] line-clamp-2">{goal.notes}</p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#7A634C]">
              <span className="uppercase tracking-wider font-semibold">{categoryLabel}</span>
              <span className="era-mono font-bold text-[#991B1B]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E5DAC5] overflow-hidden">
              <div className="h-full bg-[#991B1B]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 8: PARISIAN CORNER BAKERY (Ref Image 3)
     ========================================================================== */
  if (universeId === 'parisian-bakery') {
    // Badge: Scalloped Parisian Café-Menu Milestone Seal
    if (resolvedStyle === 'badge') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="flex flex-col items-center">
            <div
              className="relative w-56 h-56 rounded-full flex flex-col items-center justify-center text-center p-6"
              style={{
                backgroundColor: '#FBF7EE',
                border: '6px dotted #E6D9C2',
                boxShadow: '0 8px 22px rgba(114, 92, 68, 0.18), inset 0 0 0 2px #D6BE96',
                color: '#463326',
              }}
            >
              {/* Inner fine gold café border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-full"
                style={{ border: '1.5px solid #C8A66D' }}
              />
              {/* Little Golden Croissant Emblem */}
              <svg width="32" height="20" viewBox="0 0 36 22" aria-hidden="true" className="mb-1">
                <path
                  d="M6 16 C8 7 14 4 18 4 C22 4 28 7 30 16 C25 14 21 13 18 13 C15 13 11 14 6 16 Z"
                  fill="#D49A54"
                  stroke="#8C5D2A"
                  strokeWidth="1.2"
                />
                <path d="M13 5 Q15 10 14 13 M23 5 Q21 10 22 13" stroke="#8C5D2A" strokeWidth="1" fill="none" />
              </svg>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#A27C5A]">
                {categoryLabel}
              </span>
              <h3
                className="text-lg font-bold italic leading-tight mt-0.5 line-clamp-2"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {goal.title}
              </h3>
              <span className="mt-1.5 px-2.5 py-0.5 text-[11px] font-semibold era-mono rounded-full bg-[#F3E7D3] text-[#7D5838] border border-[#D4B88E]">
                {goal.progress}%
              </span>
              <span className="text-[11px] tracking-[0.26em] text-[#C8A25F] mt-1">★ ★ ★</span>
            </div>
            <div className="w-full max-w-[260px]">
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </div>
        </article>
      );
    }

    // Note: Delicate Café Notebook Paper with Gold Binder Clip + Scalloped Stamp
    if (resolvedStyle === 'note') {
      const useGoldClip = idx % 2 === 0;
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          {useGoldClip ? (
            <AntiqueBinderClip gold className="absolute -top-2 left-1/2 -translate-x-1/2 z-20" />
          ) : (
            <BrassThumbtack size={18} className="absolute top-0 left-1/2 -translate-x-1/2 z-20" />
          )}

          <div
            className="relative p-5 pl-7 pt-7 space-y-2.5"
            style={{
              backgroundColor: '#FAF5EA',
              border: '1px solid #DDD0BC',
              borderRadius: '4px',
              boxShadow: '0 8px 20px rgba(114, 92, 68, 0.14)',
              color: '#433227',
            }}
          >
            {/* Subtle left notebook perforations */}
            {useGoldClip && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-4 bottom-4 left-2 flex flex-col justify-between"
              >
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    className="w-2 h-2 rounded-full block"
                    style={{ backgroundColor: '#EAE3D3', border: '1px solid #D1C2AC' }}
                  />
                ))}
              </div>
            )}

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B37A7E]">
                  Café Note · {categoryLabel}
                </p>
                <h3
                  className="text-xl font-bold italic leading-snug mt-0.5"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {goal.title}
                </h3>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 px-2 py-1 text-[9px] italic font-semibold rounded-full"
                style={{
                  backgroundColor: '#F3EAD9',
                  border: '1.5px solid #CDB898',
                  color: '#7B5E47',
                  fontFamily: "'Playfair Display', Georgia, serif",
                }}
              >
                Rêver Grand
              </span>
            </div>

            {goal.notes && (
              <p
                className="text-base leading-snug text-[#5D493C]"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}

            <div className="flex items-center justify-between text-[10px] era-mono pt-1 text-[#8A7564]">
              <span>{goal.targetDate || 'Petit à petit'}</span>
              <span className="font-bold text-[#B37A7E]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#ECE1CF] overflow-hidden">
              <div className="h-full bg-[#C98E92]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Framed: Wax-Sealed Vintage Parisian Postcard
    if (resolvedStyle === 'framed') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <WaxSealEmblem className="absolute -top-2 left-1/2 -translate-x-1/2 z-20" />
          <div
            className="relative p-3.5 pt-7 space-y-2.5"
            style={{
              backgroundColor: '#F4EBDA',
              border: '1.5px solid #D3C3A9',
              borderRadius: '6px',
              boxShadow: '0 8px 22px rgba(114, 92, 68, 0.16)',
              color: '#433227',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9E7858]">
                  Carte Postale · {categoryLabel}
                </p>
                <h3
                  className="text-lg font-bold italic leading-snug"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {goal.title}
                </h3>
              </div>
              <div
                aria-hidden="true"
                className="shrink-0 w-9 h-10 flex items-center justify-center text-[9px] font-bold"
                style={{
                  backgroundColor: '#E5CFC3',
                  border: '1.5px dashed #B58777',
                  color: '#7F5043',
                }}
              >
                PARIS
              </div>
            </div>

            {hasValidImage && (
              <div className={`relative ${photoAspect} w-full overflow-hidden border border-[#D4C4AA] bg-[#E8DEC8]`}>
                <img
                  src={goal.imageUrl}
                  alt={goal.title}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={onImageError}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {goal.notes && (
              <p className="text-xs italic leading-snug text-[#645042] line-clamp-2">{goal.notes}</p>
            )}

            <div className="flex items-center justify-between text-[10px] era-mono text-[#8A7564]">
              <span>{goal.targetDate || 'Par Avion'}</span>
              <span className="font-bold text-[#A87946]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E6DAC4] overflow-hidden">
              <div className="h-full bg-[#B68754]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Polaroid: Pastel Pink Gingham Tape OR Cream Lace Washi + Gold Pin + French Postmark
    const usePinkGingham = idx % 2 === 0;
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {usePinkGingham ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 z-20 opacity-90"
            style={{
              backgroundColor: '#FFFFFF',
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(235, 175, 185, 0.58) 0px, rgba(235, 175, 185, 0.58) 8px, transparent 8px, transparent 16px), repeating-linear-gradient(0deg, rgba(235, 175, 185, 0.58) 0px, rgba(235, 175, 185, 0.58) 8px, transparent 8px, transparent 16px)',
              border: '1px solid rgba(215, 155, 165, 0.45)',
            }}
          />
        ) : (
          <>
            <BrassThumbtack size={18} className="absolute top-0 left-1/2 -translate-x-1/2 z-20" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 -right-2 w-20 h-5 rotate-[34deg] z-20"
              style={{
                backgroundColor: 'rgba(248, 242, 228, 0.88)',
                backgroundImage:
                  'radial-gradient(rgba(182, 162, 134, 0.42) 1.5px, transparent 1.5px)',
                backgroundSize: '7px 7px',
                borderTop: '1px dashed #CBBBA2',
                borderBottom: '1px dashed #CBBBA2',
              }}
            />
          </>
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FFFDF9',
            border: '1px solid #E4D8C6',
            borderRadius: '3px',
            boxShadow: '0 8px 22px rgba(114, 92, 68, 0.16)',
            color: '#433227',
          }}
        >
          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#F2E9DB]`}>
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
              <div className="w-full h-full flex items-center justify-center text-xs italic text-[#8D7867]">
                {categoryLabel}
              </div>
            )}
            {/* Pale blue Parisian circular postmark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 w-11 h-11 rounded-full flex items-center justify-center text-[7px] font-bold uppercase text-center leading-tight opacity-70"
              style={{
                border: '1.4px solid #5B738C',
                color: '#4B637C',
                backgroundColor: 'rgba(255,255,255,0.45)',
              }}
            >
              PARIS
              <br />
              1928
            </div>
          </div>

          <div className="pt-3 px-1.5 space-y-1">
            <h3
              className="text-xl font-bold italic leading-tight"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p
                className="text-[16px] leading-snug text-[#6D594B] line-clamp-2"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[10px] pt-1 text-[#8D7A6B]">
              <span className="uppercase tracking-wider font-semibold">{categoryLabel}</span>
              <span className="era-mono font-bold text-[#B37A7E]">
                {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE5D5] overflow-hidden">
              <div className="h-full bg-[#D995A0]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 9: VINYL RECORD SHOP (Ref Image 4)
     ========================================================================== */
  if (universeId === 'vinyl-shop') {
    // Badge: Gleaming Gold / Platinum Record Milestone Disc
    if (resolvedStyle === 'badge') {
      const isPlatinum = goal.progress >= 100 || idx % 2 === 1;
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <div className="flex flex-col items-center">
            <div
              className="relative w-56 h-56 rounded-full flex flex-col items-center justify-center text-center p-6"
              style={{
                background: isPlatinum
                  ? 'conic-gradient(from 35deg, #D9DEE5, #F9FAFB, #B7C0CD, #F1F5F9, #C4CDD9, #FFFFFF, #D9DEE5)'
                  : 'conic-gradient(from 35deg, #CFA23B, #FAE79C, #B98928, #F4D87A, #C99B36, #FFF1B8, #CFA23B)',
                border: '5px solid #FFFFFF',
                boxShadow: '0 10px 24px rgba(32, 18, 6, 0.34), inset 0 0 0 1px rgba(0,0,0,0.2)',
                color: '#1E1B18',
              }}
            >
              {/* Concentric Vinyl Microgrooves */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-full"
                style={{ border: '1px solid rgba(30, 27, 24, 0.18)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-full"
                style={{ border: '1px solid rgba(30, 27, 24, 0.14)' }}
              />
              {/* Center label */}
              <div className="relative z-10 px-2">
                <span className="text-[9px] font-black uppercase tracking-[0.18em] text-[#4A3B23]">
                  {isPlatinum ? 'Platinum Record' : 'Gold Record'} · {categoryLabel}
                </span>
                <h3 className="text-lg font-black leading-tight mt-1 line-clamp-2">{goal.title}</h3>
                <span className="inline-block mt-2 px-2.5 py-0.5 text-[11px] font-black era-mono rounded-full bg-[#1C1917] text-[#F9E48E]">
                  {goal.progress}%
                </span>
              </div>
            </div>
            <div className="w-full max-w-[260px]">
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </div>
        </article>
      );
    }

    // Note: Bright Canary-Yellow Sticky Note + Kraft Masking Tape + Guitar Pick Sticker
    if (resolvedStyle === 'note') {
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-16 h-5 -rotate-3 z-20"
            style={{
              backgroundColor: 'rgba(235, 220, 185, 0.85)',
              border: '1px solid rgba(154, 130, 92, 0.4)',
            }}
          />
          <div
            className="relative p-5 pt-6 space-y-2.5"
            style={{
              backgroundColor: '#F7E98C',
              backgroundImage: 'linear-gradient(155deg, #FBF09E 0%, #F1DF73 100%)',
              border: '1px solid #D8C252',
              borderRadius: '2px',
              boxShadow: '0 8px 20px rgba(32, 18, 6, 0.28)',
              color: '#1F1B16',
            }}
          >
            <GuitarPickBadge label="PLAY" className="absolute -top-2 -right-2 z-20 rotate-12" />
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#9A3412]">
              Setlist · {categoryLabel}
            </p>
            <h3 className="text-xl font-black uppercase tracking-tight leading-snug pr-7">
              {goal.title}
            </h3>
            {goal.notes && (
              <p
                className="text-base leading-snug text-[#3D3322]"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.notes}
              </p>
            )}
            <div className="flex items-center justify-between text-[11px] font-bold era-mono pt-1 text-[#5A4B2C]">
              <span>{goal.targetDate || 'Stay Tuned'}</span>
              <span className="text-[#C2410C]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#DFCE68] overflow-hidden">
              <div className="h-full bg-[#1F1B16]" style={{ width: `${goal.progress}%` }} />
            </div>
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </article>
      );
    }

    // Framed: Square Vinyl Album Sleeve (with Peeking Black LP!) OR Perforated Concert Ticket Stub
    if (resolvedStyle === 'framed') {
      const isTicketStub = idx % 2 === 1;

      if (isTicketStub) {
        return (
          <article {...wrapperProps}>
            {renderFloatingCornerTools()}
            <GuitarPickBadge label="TOUR" className="absolute -top-1 right-3 z-20 rotate-6" />
            <div
              className="relative flex overflow-hidden"
              style={{
                backgroundColor: '#EFE4CC',
                border: '1.5px solid #B8A382',
                borderRadius: '6px',
                boxShadow: '0 8px 22px rgba(32, 18, 6, 0.3)',
                color: '#251E18',
              }}
            >
              {/* Left Barcode Stub Strip */}
              <div
                aria-hidden="true"
                className="w-10 shrink-0 flex flex-col items-center justify-center py-3 px-1.5 border-r-2 border-dashed border-[#B8A382]"
                style={{ backgroundColor: '#E6D8BC' }}
              >
                <div
                  className="w-4 h-24"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, #251E18 0px, #251E18 2px, transparent 2px, transparent 4px, #251E18 4px, #251E18 5px, transparent 5px, transparent 8px)',
                  }}
                />
                <span className="text-[7px] font-bold era-mono mt-1.5 tracking-widest">ADMIT</span>
              </div>

              <div className="flex-1 p-3.5 space-y-2 min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#B9432E]">
                  World Tour · {categoryLabel}
                </p>
                <h3 className="text-lg font-black leading-tight pr-6">{goal.title}</h3>
                {hasValidImage && (
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded border border-[#B8A382] bg-[#DDD0B5]">
                    <img
                      src={goal.imageUrl}
                      alt={goal.title}
                      crossOrigin="anonymous"
                      referrerPolicy="no-referrer"
                      onError={onImageError}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {goal.notes && (
                  <p className="text-xs leading-snug text-[#544638] line-clamp-2">{goal.notes}</p>
                )}
                <div className="flex items-center justify-between text-[10px] font-bold era-mono text-[#6B5A48]">
                  <span>{goal.targetDate || 'VIP Pass'}</span>
                  <span className="text-[#B9432E]">{goal.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#DACBAd] overflow-hidden">
                  <div className="h-full bg-[#B9432E]" style={{ width: `${goal.progress}%` }} />
                </div>
                {renderMilestonesDrawer()}
                {renderCardActions(false)}
              </div>
            </div>
          </article>
        );
      }

      // Square Vintage Vinyl Album Sleeve with Peeking Black Record
      return (
        <article {...wrapperProps}>
          {renderFloatingCornerTools()}
          <BrassThumbtack size={17} className="absolute top-4 right-5 z-20" />
          <div className="relative pr-4">
            {/* Black Grooved Vinyl LP Peeking Out Right Edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-0 w-16 h-36 rounded-r-full"
              style={{
                background:
                  'repeating-radial-gradient(circle at 0% 50%, #171717 0px, #171717 4px, #2D2D2D 5px, #171717 6px)',
                boxShadow: '4px 6px 14px rgba(0,0,0,0.38)',
              }}
            />
            <div
              className="relative p-4 space-y-2.5"
              style={{
                backgroundColor: '#EFE8D6',
                border: '1.5px solid #C5B698',
                borderRadius: '3px',
                boxShadow: '0 10px 24px rgba(32, 18, 6, 0.34)',
                color: '#1E1A16',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#7D6547]">
                    ALBUM · {categoryLabel}
                  </p>
                  <h3 className="text-lg font-black uppercase tracking-tight leading-tight">
                    {goal.title}
                  </h3>
                </div>
                <span
                  className="shrink-0 px-2 py-0.5 text-[9px] font-black uppercase rounded-full"
                  style={{ backgroundColor: '#5A4A35', color: '#F6EED9' }}
                >
                  A-SIDE
                </span>
              </div>

              {hasValidImage && (
                <div className="relative aspect-square w-full overflow-hidden border border-[#2B241D]/30 bg-[#DFD5BE]">
                  <img
                    src={goal.imageUrl}
                    alt={goal.title}
                    crossOrigin="anonymous"
                    referrerPolicy="no-referrer"
                    onError={onImageError}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {goal.notes && (
                <p
                  className="text-base leading-snug text-[#4A3D2E] line-clamp-2"
                  style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
                >
                  {goal.notes}
                </p>
              )}

              <div className="flex items-center justify-between text-[10px] font-bold era-mono text-[#6A5A46]">
                <span>{goal.targetDate || '33⅓ RPM'}</span>
                <span className="text-[#C8432E]">{goal.progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#DDD2BC] overflow-hidden">
                <div className="h-full bg-[#1E1A16]" style={{ width: `${goal.progress}%` }} />
              </div>
              {renderMilestonesDrawer()}
              {renderCardActions(false)}
            </div>
          </div>
        </article>
      );
    }

    // Polaroid: Black-and-White Checkered Washi Tape + Mini Vinyl Disc + Masking-Tape Track Label
    const useCheckeredTape = idx % 2 === 0;
    const trackBadge = idx % 2 === 0 ? `Track ${idx + 1}` : 'Side B';
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {useCheckeredTape ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 z-20 shadow-sm"
            style={{
              backgroundColor: '#FFFFFF',
              backgroundImage:
                'linear-gradient(45deg, #171717 25%, transparent 25%), linear-gradient(-45deg, #171717 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #171717 75%), linear-gradient(-45deg, transparent 75%, #171717 75%)',
              backgroundSize: '10px 10px',
              backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
            }}
          />
        ) : (
          <BrassThumbtack size={20} className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20" />
        )}

        <div
          className="relative p-3 pb-4"
          style={{
            backgroundColor: '#FAF7F0',
            border: '1px solid #DDD2BE',
            borderRadius: '3px',
            boxShadow: '0 10px 26px rgba(32, 18, 6, 0.34)',
            color: '#1E1A16',
          }}
        >
          {useCheckeredTape && <MiniVinylDisc className="absolute -right-3 top-6 z-20" />}

          <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#E5DAC6]`}>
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
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#6E5C48]">
                {categoryLabel}
              </div>
            )}
          </div>

          <div className="pt-3 px-1.5 space-y-1.5">
            <h3 className="text-base font-black tracking-tight leading-snug">{goal.title}</h3>
            {/* Masking-tape Track/Side strip */}
            <div
              className="inline-block px-2.5 py-0.5 text-[11px] font-bold -rotate-1"
              style={{
                backgroundColor: '#E9DCBC',
                color: '#3F3223',
                border: '1px solid rgba(154, 130, 92, 0.35)',
              }}
            >
              {trackBadge} · {categoryLabel}
            </div>
            {goal.notes && (
              <p className="text-xs leading-snug text-[#5A4B3C] line-clamp-2">{goal.notes}</p>
            )}
            <div className="flex items-center justify-between text-[10px] era-mono pt-0.5 text-[#7B6955]">
              <span>{goal.targetDate || 'On Rotation'}</span>
              <span className="font-bold text-[#C8432E]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E5DAC4] overflow-hidden">
              <div className="h-full bg-[#E05A47]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  /* ==========================================================================
     THEME 10: STORYBOOK TREEHOUSE (Ref Image 5)
     ========================================================================== */
  // Badge: Tied Kraft-Paper Circular Hanging Tag with Jute Twine Bow
  if (resolvedStyle === 'badge') {
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        <div className="flex flex-col items-center">
          {/* Rustic Jute Twine Bow Above Hanging Tag */}
          <svg
            width="92"
            height="42"
            viewBox="0 0 96 44"
            aria-hidden="true"
            className="pointer-events-none -mb-3.5 z-20 drop-shadow-sm"
          >
            <path
              d="M48 34 C36 22 14 26 16 14 C18 4 38 14 48 28 C58 14 78 4 80 14 C82 26 60 22 48 34 Z"
              fill="none"
              stroke="#9C7A52"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M48 30 L34 42 M48 30 L62 42"
              stroke="#9C7A52"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="48" cy="30" r="4.5" fill="#B59164" stroke="#6E5233" strokeWidth="1.2" />
          </svg>

          <div
            className="relative w-56 h-56 rounded-full flex flex-col items-center justify-center text-center p-6 pt-8"
            style={{
              background: 'radial-gradient(circle at 45% 40%, #FAF3E2 0%, #EFE1C2 88%, #DFCCA6 100%)',
              border: '2px solid #C6B08A',
              boxShadow: '0 10px 24px rgba(56, 40, 22, 0.24)',
              color: '#3D2E20',
            }}
          >
            {/* Brass Hanging Eyelet */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full"
              style={{ backgroundColor: '#7C5C42', border: '2.5px solid #B99764' }}
            />

            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#667D4F]">
              {categoryLabel}
            </span>
            <h3
              className="text-2xl font-bold leading-tight mt-0.5 line-clamp-2"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-[11px] text-[#6B5742] mt-1 line-clamp-2">{goal.notes}</p>
            )}
            <span className="mt-2 px-2.5 py-0.5 text-[11px] font-bold era-mono rounded-full bg-[#E5D7B7] text-[#4E3A26] border border-[#BFA87E]">
              ✦ {goal.progress}% ✦
            </span>
          </div>
          <div className="w-full max-w-[260px]">
            {renderMilestonesDrawer()}
            {renderCardActions(false)}
          </div>
        </div>
      </article>
    );
  }

  // Note: Torn Spiral-Notebook Watercolor Page with Wooden Thumbtack & Leaf Sprigs
  if (resolvedStyle === 'note') {
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        {/* Wooden Thumbtack */}
        <svg
          width="26"
          height="28"
          viewBox="0 0 28 30"
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-20 drop-shadow"
        >
          <path d="M13 18 L15 27 L17 18 Z" fill="#6B7280" />
          <ellipse cx="14" cy="10" rx="8.5" ry="6.5" fill="#9E6E42" stroke="#5A3A1E" strokeWidth="1.5" />
          <ellipse cx="12" cy="8" rx="3" ry="1.6" fill="#D5AD82" opacity="0.65" />
        </svg>

        <div
          className="relative p-5 pl-8 pt-7 space-y-2.5 overflow-hidden"
          style={{
            backgroundColor: '#FAF6EB',
            backgroundImage:
              'radial-gradient(circle at 92% 14%, rgba(138, 165, 114, 0.2), transparent 34%), radial-gradient(circle at 12% 88%, rgba(138, 165, 114, 0.18), transparent 34%)',
            border: '1.5px solid #D3C6AE',
            borderRadius: '4px 10px 6px 8px',
            boxShadow: '0 8px 22px rgba(56, 40, 22, 0.18)',
            color: '#3B2D20',
          }}
        >
          {/* Left torn spiral holes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 bottom-4 left-2 flex flex-col justify-between"
          >
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className="w-2.5 h-2.5 rounded-full block"
                style={{ backgroundColor: '#7C5C42', opacity: 0.55 }}
              />
            ))}
          </div>

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#637B4E]">
                Woodland Note · {categoryLabel}
              </p>
              <h3
                className="text-2xl font-bold leading-snug mt-0.5"
                style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
              >
                {goal.title}
              </h3>
            </div>
            <span
              aria-hidden="true"
              className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[8px] font-bold text-center leading-tight"
              style={{
                backgroundColor: '#EEF2E4',
                border: '1.5px solid #8DA677',
                color: '#4F653C',
              }}
            >
              Grow
              <br />
              Daily
            </span>
          </div>

          {goal.notes && (
            <p
              className="text-[17px] leading-snug text-[#5A4837]"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.notes}
            </p>
          )}

          <div className="flex items-center justify-between text-[10px] era-mono pt-1 text-[#7D6A54]">
            <span>{goal.targetDate || 'Storybook Era'}</span>
            <span className="font-bold text-[#637B4E]">{goal.progress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#E6DEC9] overflow-hidden">
            <div className="h-full bg-[#7A9462]" style={{ width: `${goal.progress}%` }} />
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  // Framed: Woodland Botanical / Mountain Map Postcard with Sage Tape & Mushroom Sticker
  if (resolvedStyle === 'framed') {
    return (
      <article {...wrapperProps}>
        {renderFloatingCornerTools()}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 -rotate-1 z-20"
          style={{
            backgroundColor: 'rgba(130, 152, 102, 0.78)',
            border: '1px solid rgba(92, 114, 68, 0.45)',
          }}
        />
        <div
          className="relative p-3.5 pt-5 space-y-2.5"
          style={{
            backgroundColor: '#F3EAD4',
            border: '1.5px solid #C8B696',
            borderRadius: '4px',
            boxShadow: '0 8px 22px rgba(56, 40, 22, 0.2)',
            color: '#3B2D20',
          }}
        >
          <WoodlandMushroomSticker className="absolute -right-2.5 bottom-14 z-20" />

          {hasValidImage && (
            <div className={`relative ${photoAspect} w-full overflow-hidden border border-[#C6B391] bg-[#E3D8BF]`}>
              <img
                src={goal.imageUrl}
                alt={goal.title}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={onImageError}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="space-y-1 pr-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#637B4E]">
              Field Postcard · {categoryLabel}
            </p>
            <h3
              className="text-2xl font-bold leading-tight"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.title}
            </h3>
            {goal.notes && (
              <p className="text-xs leading-snug text-[#5D4C3B] line-clamp-2">{goal.notes}</p>
            )}
            <div className="flex items-center justify-between text-[10px] era-mono pt-1 text-[#7D6A54]">
              <span>{goal.targetDate || 'Forest Trail'}</span>
              <span className="font-bold text-[#9A4B34]">{goal.progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E3D7BC] overflow-hidden">
              <div className="h-full bg-[#7A9462]" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
          {renderMilestonesDrawer()}
          {renderCardActions(false)}
        </div>
      </article>
    );
  }

  // Polaroid: Twin Wooden Clothespins on Twine OR Botanical Leaf Washi + Pressed Flower Stamp
  const useClothespins = idx % 2 === 0;
  return (
    <article {...wrapperProps}>
      {renderFloatingCornerTools()}
      {useClothespins ? (
        <>
          <WoodenClothespin className="absolute -top-3 left-6 -rotate-6 z-20" />
          <WoodenClothespin className="absolute -top-3 right-8 rotate-6 z-20" />
        </>
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 rotate-1 z-20"
          style={{
            backgroundColor: '#E8DEC6',
            backgroundImage:
              'radial-gradient(#7A9462 2px, transparent 2px), radial-gradient(#C88B58 2px, transparent 2px)',
            backgroundSize: '12px 12px',
            backgroundPosition: '0 0, 6px 6px',
            border: '1px solid rgba(138, 120, 92, 0.45)',
          }}
        />
      )}

      <div
        className="relative p-3 pb-4"
        style={{
          backgroundColor: '#FCF8EE',
          border: '1px solid #DFD3BC',
          borderRadius: '3px',
          boxShadow: '0 10px 24px rgba(56, 40, 22, 0.22)',
          color: '#3B2D20',
        }}
      >
        <div className={`relative ${photoAspect} w-full overflow-hidden bg-[#EAE0CA]`}>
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
            <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#7A6852]">
              {categoryLabel}
            </div>
          )}
          {/* Pressed Botanical Postage Stamp bottom-right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 right-2 w-9 h-10 flex items-center justify-center text-sm shadow-sm"
            style={{
              backgroundColor: '#FBF5E6',
              border: '2px dashed #B9A37E',
              color: '#7A9462',
            }}
          >
            ✿
          </div>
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
              className="text-[16px] leading-snug text-[#63523F] line-clamp-2"
              style={{ fontFamily: "'Caveat', var(--era-font-display), cursive" }}
            >
              {goal.notes}
            </p>
          )}
          <div className="flex items-center justify-between text-[10px] pt-1 text-[#7D6A54]">
            <span className="uppercase tracking-wider font-semibold">{categoryLabel}</span>
            <span className="era-mono font-bold text-[#637B4E]">
              {goal.progress}% {goal.targetDate ? `· ${goal.targetDate}` : ''}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#EAE0CA] overflow-hidden">
            <div className="h-full bg-[#7A9462]" style={{ width: `${goal.progress}%` }} />
          </div>
        </div>
        {renderMilestonesDrawer()}
        {renderCardActions(false)}
      </div>
    </article>
  );
};
