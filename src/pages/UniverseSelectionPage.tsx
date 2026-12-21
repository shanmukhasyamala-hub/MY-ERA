import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MousePointer2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import { useTheme } from '../hooks/useTheme';
import { CompanionAvatar } from '../components/CompanionAvatar';
import type { UniverseId } from '../types';

interface UniverseSelectionPageProps {
  onBackToOpening: () => void;
  onConfirmUniverse: (universeId: UniverseId) => void;
  isAuthenticated: boolean;
}

export const UniverseSelectionPage: React.FC<UniverseSelectionPageProps> = ({
  onBackToOpening,
  onConfirmUniverse,
  isAuthenticated,
}) => {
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

  const cardClass =
    theme.cardStyle === 'retro-3d'
      ? 'era-card-retro-3d'
      : theme.cardStyle === 'comic-ink'
        ? 'era-card-comic-ink'
        : theme.cardStyle === 'polaroid-note'
          ? 'era-card-polaroid-note'
          : theme.cardStyle === 'vintage-cel'
            ? 'era-card-vintage-cel'
            : theme.cardStyle === 'wooden-sign'
              ? 'era-card-wooden-sign'
              : 'era-card-default';

  const buttonClass =
    theme.buttonStyle === 'chunky-3d'
      ? 'era-btn-chunky-3d'
      : theme.buttonStyle === 'comic-slam'
        ? 'era-btn-comic-slam'
        : '';

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header
        className="w-full border-b backdrop-blur-sm sticky top-0 z-30"
        style={{
          backgroundColor: 'var(--era-surface)',
          borderColor: 'var(--era-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToOpening}
            className="inline-flex items-center gap-2 text-sm font-bold era-display whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            MY ERA
          </button>

          <p
            className="hidden md:block text-xs font-medium truncate"
            style={{ color: 'var(--era-text-muted)' }}
          >
            Live Preview: {theme.name} · Cursor: {theme.cursor.label} · Companion: {companion.name}
          </p>

          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              onConfirmUniverse(theme.id);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <span>{isAuthenticated ? `Enter ${theme.name}` : `Continue with ${theme.name}`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Heading + Selected Universe Spotlight */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-4">
            <p className="text-xs font-semibold" style={{ color: 'var(--era-accent)' }}>
              Step 1 · Universe Selection
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold era-display leading-tight">
              Choose the universe that feels like your era
            </h1>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
              Click any world below to experience its live colors, typography, ambient atmosphere,
              custom desktop cursor, and companion immediately. You can switch anytime without losing
              a single record.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCustomCursorEnabled(!customCursorEnabled)}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <MousePointer2 className="w-3.5 h-3.5" />
                Custom Cursor: {customCursorEnabled ? 'On' : 'Off'}
              </button>

              {theme.hasChiptuneAudio && (
                <button
                  type="button"
                  onClick={() => setChiptuneAudioEnabled(!chiptuneAudioEnabled)}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {chiptuneAudioEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  Chiptune Audio: {chiptuneAudioEnabled ? 'On' : 'Off'}
                </button>
              )}

              <button
                type="button"
                onClick={() => triggerWow()}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent-soft)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-accent)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                Preview Celebration
              </button>
            </div>
          </div>

          {/* Active Theme Live Spotlight Card */}
          <motion.div
            key={theme.id}
            initial={{ opacity: 0.75, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className={`lg:col-span-7 p-6 flex flex-col justify-between gap-5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <CompanionAvatar companionId={companion.id} size={52} />
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold era-display">{theme.name}</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                    Companion: {companion.name} ({companion.role}) · Cursor: {theme.cursor.label}
                  </p>
                </div>
              </div>
              <span
                className="h-9 w-24 rounded-lg shrink-0"
                style={{ background: theme.previewGradient }}
                aria-hidden="true"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Signature Mechanic
                </p>
                <p className="text-sm font-semibold mt-1">{theme.vocabulary.mechanicTitle}</p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  {theme.vocabulary.mechanicDescription}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Universe Vocabulary
                </p>
                <p className="text-sm font-semibold mt-1">
                  {theme.vocabulary.goals} · {theme.vocabulary.habits}
                </p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                  Keywords: {theme.vocabulary.keywords.join(' · ')}
                </p>
              </div>
            </div>

            {/* Companion Archetype Selector (Comic Heroes & Cat & Mouse Chase) */}
            {theme.companions.length > 1 && (
              <div className="pt-3 border-t flex flex-wrap items-center gap-2" style={{ borderColor: 'var(--era-border)' }}>
                <span className="text-xs font-medium" style={{ color: 'var(--era-text-muted)' }}>
                  Choose companion archetype:
                </span>
                {theme.companions.map((arch) => {
                  const selected = arch.id === companion.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => setCompanionArchetype(arch.id)}
                      className="px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor: selected ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color: selected ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                        borderRadius: 'var(--era-radius-button)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      {arch.name} — {arch.role}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs italic" style={{ color: 'var(--era-text-secondary)' }}>
                “{companion.greeting}”
              </p>
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  onConfirmUniverse(theme.id);
                }}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <span>{isAuthenticated ? 'Return to Workspace' : 'Continue to Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </section>

        {/* All 10 Universes Grid */}
        <section aria-label="All 10 MY ERA Universes">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {UNIVERSE_LIST.map((u, idx) => {
              const isSelected = u.id === theme.id;
              const leadComp = u.companions[0];
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setUniverse(u.id, { silent: true });
                  }}
                  className="text-left p-4 flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: isSelected ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                    border: isSelected
                      ? '2px solid var(--era-accent)'
                      : '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <div className="space-y-3">
                    <div
                      className="h-20 w-full rounded-lg p-3 flex items-end justify-between"
                      style={{ background: u.previewGradient }}
                    >
                      <CompanionAvatar companionId={leadComp.id} size={36} />
                      <span className="text-[11px] font-bold text-white/95 era-mono">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold leading-snug">{u.name}</h3>
                        {isSelected && (
                          <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
                        )}
                      </div>
                      <p
                        className="text-xs mt-1 leading-relaxed line-clamp-2"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {u.tagline}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] pt-2 border-t" style={{ borderColor: 'var(--era-border)', color: 'var(--era-text-muted)' }}>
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
