import React, { useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MousePointer2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { THEME_CONFIGS } from '../themes/themeConfig';
import { useTheme } from '../hooks/useTheme';
import { CompanionAvatar } from '../components/CompanionAvatar';
import type { ThemeConfig, UniverseId } from '../types';

interface UniverseSelectionPageProps {
  onBackToOpening: () => void;
  onConfirmUniverse: (universeId: UniverseId) => void;
  isAuthenticated: boolean;
}

const ORDERED_WORLD_IDS: UniverseId[] = [
  // Row 1: Warm & natural stationery/storybook worlds
  'pastel-scrapbook',
  'enchanted-studio',
  'storybook-treehouse',
  'parisian-bakery',
  'alpine-chalet',
  // Row 2: Tactile vintage & bold graphic worlds
  'vinyl-shop',
  'cat-mouse-chase',
  'comic-heroes',
  'retro-arcade',
  'space-odyssey',
];

const LIGHT_SWATCH_IDS: UniverseId[] = [
  'pastel-scrapbook',
  'enchanted-studio',
  'storybook-treehouse',
  'parisian-bakery',
  'cat-mouse-chase',
];

// Tracks initial entry during this session so fresh visits default to Pastel Scrapbook
// without overwriting a world the user picks before navigating to Sign In and returning.
let hasDefaultedInitialWorld = false;

export const UniverseSelectionPage: React.FC<UniverseSelectionPageProps> = ({
  onBackToOpening,
  onConfirmUniverse,
  isAuthenticated,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {
    theme,
    companion,
    customCursorEnabled,
    chiptuneAudioEnabled,
    setUniverse,
    setCompanionArchetype,
    setCustomCursorEnabled,
    setChiptuneAudioEnabled,
    triggerWow,
    playThemeTapSound,
  } = useTheme();

  // Default initial active world on entry to Pastel Scrapbook
  useEffect(() => {
    if (hasDefaultedInitialWorld) return;
    hasDefaultedInitialWorld = true;
    if (!isAuthenticated && theme.id === 'space-odyssey') {
      setUniverse('pastel-scrapbook', { silent: true });
    }
  }, [isAuthenticated, setUniverse, theme.id]);

  const orderedWorlds = useMemo<ThemeConfig[]>(
    () => ORDERED_WORLD_IDS.map((id) => THEME_CONFIGS[id]).filter(Boolean),
    []
  );

  // Use the warm oatmeal stationery palette when Pastel Scrapbook is active,
  // and let every other world preview its full live palette, typography, and backdrop.
  const isOatmealMode = theme.id === 'pastel-scrapbook';

  const displayFont = isOatmealMode
    ? "'Playfair Display', Georgia, 'Times New Roman', serif"
    : 'var(--era-font-display)';
  const bodyFont = isOatmealMode
    ? "'DM Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif"
    : 'var(--era-font-body)';

  const primaryText = isOatmealMode ? '#2C241E' : 'var(--era-text-primary)';
  const secondaryText = isOatmealMode ? '#4F443C' : 'var(--era-text-secondary)';
  const mutedText = isOatmealMode ? '#6B5F55' : 'var(--era-text-muted)';
  const accentBg = isOatmealMode ? '#5B6E4E' : 'var(--era-accent)';
  const accentHoverBg = isOatmealMode ? '#4D5F41' : 'var(--era-accent-hover)';
  const accentText = isOatmealMode ? '#FAF8F4' : 'var(--era-accent-text)';
  const cardSurface = isOatmealMode ? '#FBF8F3' : 'var(--era-surface)';
  const subtleSurface = isOatmealMode ? '#F4EEE3' : 'var(--era-surface-alt)';
  const selectedCardBg = isOatmealMode ? '#F3F5EE' : 'var(--era-accent-soft)';
  const hairlineBorder = isOatmealMode ? 'rgba(44, 36, 30, 0.12)' : 'var(--era-border)';
  const cardBorder = isOatmealMode ? 'rgba(44, 36, 30, 0.15)' : 'var(--era-border-strong)';
  const cardShadow = isOatmealMode
    ? '0 8px 24px rgba(44, 36, 30, 0.06), 0 1px 3px rgba(44, 36, 30, 0.04)'
    : 'var(--era-card-shadow)';

  const cardClass = isOatmealMode
    ? ''
    : theme.cardStyle === 'retro-3d'
      ? 'era-card-retro-3d'
      : theme.cardStyle === 'comic-ink'
        ? 'era-card-comic-ink'
        : theme.cardStyle === 'vintage-cel'
          ? 'era-card-vintage-cel'
          : theme.cardStyle === 'wooden-sign'
            ? 'era-card-wooden-sign'
            : 'era-card-default';

  const buttonClass = isOatmealMode
    ? ''
    : theme.buttonStyle === 'chunky-3d'
      ? 'era-btn-chunky-3d'
      : theme.buttonStyle === 'comic-slam'
        ? 'era-btn-comic-slam'
        : '';

  const vocabularyTerms = useMemo(() => {
    const raw = [
      theme.vocabulary.goals,
      theme.vocabulary.habits,
      ...theme.vocabulary.keywords.map((k) => k.charAt(0).toUpperCase() + k.slice(1)),
    ];
    return Array.from(new Set(raw)).join(' · ');
  }, [theme.vocabulary]);

  return (
    <div
      className="relative z-10 min-h-screen flex flex-col transition-colors duration-300"
      style={{
        backgroundColor: isOatmealMode ? '#F5F0E6' : 'transparent',
        color: primaryText,
        fontFamily: bodyFont,
      }}
    >
      {/* Subtle oatmeal linen paper grain when Pastel Scrapbook is active */}
      {isOatmealMode && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          aria-hidden="true"
          style={{
            backgroundImage: `
              radial-gradient(circle at 18% 20%, rgba(255, 252, 245, 0.55) 0%, transparent 52%),
              radial-gradient(circle at 82% 78%, rgba(226, 214, 195, 0.25) 0%, transparent 55%),
              url("data:image/svg+xml,%3Csvg viewBox='0 0 260 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E")
            `,
          }}
        />
      )}

      {/* 1. Shared Top Navigation Bar */}
      <header
        className="w-full border-b sticky top-0 z-30 backdrop-blur-sm transition-colors duration-300"
        style={{
          backgroundColor: isOatmealMode ? 'rgba(245, 240, 230, 0.94)' : 'var(--era-surface)',
          borderColor: hairlineBorder,
        }}
      >
        <div className="max-w-[1220px] mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-4 sm:gap-6">
          {/* Left: ← MY ERA serif wordmark */}
          <button
            type="button"
            onClick={onBackToOpening}
            className="inline-flex items-center gap-2.5 text-[19px] sm:text-[21px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-75"
            style={{
              fontFamily: displayFont,
              color: primaryText,
            }}
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.9]" aria-hidden="true" />
            <span>MY ERA</span>
          </button>

          {/* Center: Calm live preview status pill */}
          <div
            className="hidden lg:inline-flex items-center px-4 py-1.5 rounded-[10px] text-[13px] font-normal truncate max-w-[540px] transition-colors"
            style={{
              backgroundColor: isOatmealMode ? '#FBF8F3' : 'var(--era-surface-alt)',
              border: `1px solid ${cardBorder}`,
              color: isOatmealMode ? '#3D342C' : 'var(--era-text-secondary)',
            }}
          >
            <span className="truncate">
              Live Preview: {theme.name} · Cursor: {theme.cursor.label} · Companion: {companion.name}
            </span>
          </div>

          {/* Right: Solid earthy olive CTA */}
          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              onConfirmUniverse(theme.id);
            }}
            className={`group inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-[13.5px] sm:text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${buttonClass}`}
            style={{
              backgroundColor: accentBg,
              color: accentText,
              borderRadius: isOatmealMode ? '10px' : 'var(--era-radius-button)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = accentHoverBg;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = accentBg;
            }}
          >
            <span>{isAuthenticated ? `Enter ${theme.name}` : `Continue with ${theme.name}`}</span>
            <ArrowRight
              className="w-4 h-4 stroke-[1.9] transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-[1220px] mx-auto px-5 sm:px-8 pt-9 sm:pt-12 pb-14 space-y-11 sm:space-y-12">
        {/* 2. Upper Hero Section (Editorial Split + Stationery Index Preview Card) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-10 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 flex flex-col items-start space-y-5">
            <p
              className="text-[12px] font-medium tracking-[0.09em] uppercase"
              style={{ color: isOatmealMode ? '#6B5F55' : 'var(--era-accent)' }}
            >
              STEP 1 · WORLD SELECTION
            </p>

            <h1
              className="font-semibold leading-[1.09] tracking-[-0.015em]"
              style={{
                fontFamily: displayFont,
                fontSize: 'clamp(2.25rem, 4.1vw, 3.45rem)',
                color: primaryText,
                textWrap: 'balance',
              }}
            >
              <span className="block">Choose the world</span>
              <span className="block">that feels like home.</span>
            </h1>

            <p
              className="text-[15.5px] sm:text-[16.5px] leading-[1.6] max-w-[495px]"
              style={{ color: secondaryText }}
            >
              Click any world below to preview its live colors, companion, custom desktop cursor,
              and atmosphere immediately. You can switch anytime without losing a single memory.
            </p>

            {/* Tactile Paper-Styled Controls */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setCustomCursorEnabled(!customCursorEnabled)}
                aria-pressed={customCursorEnabled}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: cardSurface,
                  color: primaryText,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: isOatmealMode ? '10px' : 'var(--era-radius-button)',
                  boxShadow: isOatmealMode ? '0 1px 2px rgba(44, 36, 30, 0.04)' : undefined,
                }}
              >
                <MousePointer2
                  className="w-4 h-4 shrink-0"
                  style={{ color: isOatmealMode ? '#7C6955' : 'var(--era-accent)' }}
                  aria-hidden="true"
                />
                <span>Custom Cursor: {customCursorEnabled ? 'On' : 'Off'}</span>
              </button>

              {theme.hasChiptuneAudio && (
                <button
                  type="button"
                  onClick={() => setChiptuneAudioEnabled(!chiptuneAudioEnabled)}
                  aria-pressed={chiptuneAudioEnabled}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: cardSurface,
                    color: primaryText,
                    border: `1px solid ${cardBorder}`,
                    borderRadius: isOatmealMode ? '10px' : 'var(--era-radius-button)',
                  }}
                >
                  {chiptuneAudioEnabled ? (
                    <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Chiptune Audio: {chiptuneAudioEnabled ? 'On' : 'Off'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => triggerWow()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: cardSurface,
                  color: primaryText,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: isOatmealMode ? '10px' : 'var(--era-radius-button)',
                  boxShadow: isOatmealMode ? '0 1px 2px rgba(44, 36, 30, 0.04)' : undefined,
                }}
              >
                <Sparkles
                  className="w-4 h-4 shrink-0"
                  style={{ color: isOatmealMode ? '#C99B4E' : 'var(--era-accent)' }}
                  aria-hidden="true"
                />
                <span>Preview Celebration</span>
              </button>
            </div>
          </div>

          {/* Right Column: Stationery Index Preview Card */}
          <motion.div
            key={theme.id}
            initial={prefersReducedMotion ? false : { opacity: 0.78, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`lg:col-span-6 relative p-6 sm:p-7 flex flex-col justify-between gap-5 ${cardClass}`}
            style={{
              backgroundColor: cardSurface,
              border: `1px solid ${cardBorder}`,
              borderRadius: isOatmealMode ? '16px' : 'var(--era-radius-card)',
              boxShadow: cardShadow,
            }}
          >
            {/* Subtle Floral Washi-Tape Strip at Top Center */}
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2"
              style={{
                top: '-13px',
                width: '116px',
                height: '26px',
                transform: 'rotate(-2.5deg)',
              }}
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 116 26"
                className="w-full h-full block"
                style={{ filter: 'drop-shadow(0 2px 3px rgba(44, 36, 30, 0.08))' }}
              >
                <polygon
                  points="3,1 113,0 116,6 114,13 116,20 112,26 4,25 0,19 2,12 0,6"
                  fill={isOatmealMode ? '#EBE2D2' : 'var(--era-surface-alt)'}
                  fillOpacity="0.92"
                  stroke="rgba(44, 36, 30, 0.09)"
                  strokeWidth="0.7"
                />
                {/* Delicate miniature pressed botanical blossoms on washi tape */}
                <g opacity="0.62">
                  <circle cx="20" cy="11" r="2.6" fill="#E3B3AA" />
                  <circle cx="20" cy="11" r="1" fill="#FBF8F3" />
                  <ellipse cx="26" cy="15" rx="3" ry="1.4" transform="rotate(-24 26 15)" fill="#9EB092" />

                  <circle cx="52" cy="15" r="2.8" fill="#E8C2A8" />
                  <circle cx="52" cy="15" r="1" fill="#FBF8F3" />
                  <ellipse cx="45" cy="10" rx="2.8" ry="1.3" transform="rotate(20 45 10)" fill="#9EB092" />

                  <circle cx="78" cy="10" r="2.5" fill="#E3B3AA" />
                  <circle cx="78" cy="10" r="0.9" fill="#FBF8F3" />
                  <ellipse cx="85" cy="15" rx="3" ry="1.4" transform="rotate(-18 85 15)" fill="#9EB092" />

                  <circle cx="101" cy="13" r="2.2" fill="#E8C2A8" />
                  <circle cx="101" cy="13" r="0.8" fill="#FBF8F3" />
                </g>
              </svg>
            </div>

            {/* Card Header: Companion Avatar + World Title */}
            <div className="flex items-center gap-4 pt-1">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: subtleSurface,
                  border: `1px solid ${hairlineBorder}`,
                }}
              >
                <CompanionAvatar companionId={companion.id} size={42} />
              </div>
              <div className="min-w-0">
                <h2
                  className="text-[22px] sm:text-[26px] font-semibold leading-tight truncate"
                  style={{
                    fontFamily: displayFont,
                    color: primaryText,
                  }}
                >
                  {theme.name}
                </h2>
                <p className="text-[13px] mt-1 truncate" style={{ color: mutedText }}>
                  Companion: {companion.name} ({companion.role}) · Cursor: {theme.cursor.label}
                </p>
              </div>
            </div>

            {/* Two-Column Signature Mechanic & World Vocabulary */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t"
              style={{ borderColor: hairlineBorder }}
            >
              <div>
                <p
                  className="text-[13px] font-semibold"
                  style={{ color: primaryText }}
                >
                  Signature Mechanic
                </p>
                <p
                  className="text-[13.5px] mt-1.5 leading-[1.55]"
                  style={{ color: secondaryText }}
                >
                  <span className="font-medium" style={{ color: primaryText }}>
                    {theme.vocabulary.mechanicTitle}.
                  </span>{' '}
                  {theme.vocabulary.mechanicDescription}
                </p>
              </div>
              <div>
                <p
                  className="text-[13px] font-semibold"
                  style={{ color: primaryText }}
                >
                  World Vocabulary
                </p>
                <p
                  className="text-[13.5px] mt-1.5 leading-[1.55]"
                  style={{ color: secondaryText }}
                >
                  {vocabularyTerms}
                </p>
              </div>
            </div>

            {/* Companion Archetype Selector (preserved for Comic Heroes & Cat & Mouse Chase) */}
            {theme.companions.length > 1 && (
              <div
                className="pt-3.5 border-t flex flex-wrap items-center gap-2"
                style={{ borderColor: hairlineBorder }}
              >
                <span className="text-xs font-medium" style={{ color: mutedText }}>
                  Companion archetype:
                </span>
                {theme.companions.map((arch) => {
                  const selected = arch.id === companion.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => setCompanionArchetype(arch.id)}
                      className="px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                      style={{
                        backgroundColor: selected ? accentBg : subtleSurface,
                        color: selected ? accentText : primaryText,
                        borderRadius: '8px',
                        border: `1px solid ${selected ? accentBg : hairlineBorder}`,
                      }}
                    >
                      {arch.name} — {arch.role}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quote & Full-Width Olive CTA */}
            <div
              className="pt-4 border-t space-y-4"
              style={{ borderColor: hairlineBorder }}
            >
              <p
                className="text-[14px] italic leading-relaxed"
                style={{ color: secondaryText }}
              >
                “{companion.greeting}”
              </p>

              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  onConfirmUniverse(theme.id);
                }}
                className={`group w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-[14.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${buttonClass}`}
                style={{
                  backgroundColor: accentBg,
                  color: accentText,
                  borderRadius: isOatmealMode ? '10px' : 'var(--era-radius-button)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = accentHoverBg;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = accentBg;
                }}
              >
                <span>{isAuthenticated ? 'Return to Workspace' : 'Continue to Sign In'}</span>
                <ArrowRight
                  className="w-4 h-4 stroke-[1.9] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </motion.div>
        </section>

        {/* Subtle Divider */}
        <div
          className="w-full border-t"
          style={{ borderColor: hairlineBorder }}
          aria-hidden="true"
        />

        {/* 3. Lower 10-World Responsive Grid (2 Rows × 5 Columns) */}
        <section aria-label="All 10 MY ERA Worlds">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {orderedWorlds.map((u, idx) => {
              const isSelected = u.id === theme.id;
              const leadComp = u.companions[0];
              const isLightSwatch = LIGHT_SWATCH_IDS.includes(u.id);
              const numberLabel = String(idx + 1).padStart(2, '0');

              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setUniverse(u.id, { silent: true });
                  }}
                  aria-pressed={isSelected}
                  className="group text-left p-3.5 flex flex-col justify-between gap-3 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? selectedCardBg : cardSurface,
                    border: isSelected
                      ? `2px solid ${accentBg}`
                      : `1px solid ${cardBorder}`,
                    borderRadius: isOatmealMode ? '14px' : 'var(--era-radius-card)',
                    boxShadow: isSelected
                      ? isOatmealMode
                        ? '0 6px 18px rgba(91, 110, 78, 0.12)'
                        : 'var(--era-card-shadow)'
                      : isOatmealMode
                        ? '0 2px 8px rgba(44, 36, 30, 0.04)'
                        : undefined,
                  }}
                >
                  <div className="space-y-3">
                    {/* Gradient Swatch Header with Companion Icon + Number / Selected Checkmark */}
                    <div
                      className="h-[68px] w-full rounded-[10px] px-3 py-2.5 flex items-center justify-between relative overflow-hidden"
                      style={{
                        background:
                          u.id === 'pastel-scrapbook' && isOatmealMode
                            ? 'linear-gradient(135deg, #FBF6F0 0%, #F4E6DE 58%, #E6EDE3 100%)'
                            : u.previewGradient,
                        border: isLightSwatch ? '1px solid rgba(44, 36, 30, 0.06)' : undefined,
                      }}
                    >
                      <CompanionAvatar companionId={leadComp.id} size={34} />

                      <div className="flex flex-col items-end justify-between h-full">
                        {isSelected ? (
                          <span
                            className="w-5 h-5 rounded-full inline-flex items-center justify-center shadow-xs"
                            style={{
                              backgroundColor: accentBg,
                              color: accentText,
                            }}
                            aria-label="Selected world"
                          >
                            <Check className="w-3 h-3 stroke-[2.6]" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="h-5" aria-hidden="true" />
                        )}
                        <span
                          className="text-[12px] font-semibold tabular-nums leading-none"
                          style={{
                            color: isLightSwatch ? 'rgba(44, 36, 30, 0.65)' : 'rgba(255, 255, 255, 0.92)',
                          }}
                        >
                          {numberLabel}
                        </span>
                      </div>
                    </div>

                    {/* Title & Brief Description */}
                    <div className="px-0.5">
                      <h3
                        className="text-[14.5px] font-semibold leading-snug"
                        style={{ color: primaryText }}
                      >
                        {u.name}
                      </h3>
                      <p
                        className="text-[12.5px] mt-1.5 leading-[1.45] line-clamp-3"
                        style={{ color: secondaryText }}
                      >
                        {u.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Companion + Cursor Footer Line */}
                  <p
                    className="text-[11.5px] pt-2.5 px-0.5 border-t truncate"
                    style={{
                      borderColor: hairlineBorder,
                      color: mutedText,
                    }}
                  >
                    {leadComp.name} · {u.cursor.label}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
