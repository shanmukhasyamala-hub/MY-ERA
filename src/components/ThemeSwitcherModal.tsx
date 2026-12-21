import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Check, MousePointer2, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import { useTheme } from '../hooks/useTheme';
import { CompanionAvatar } from './CompanionAvatar';
import type { UniverseId } from '../types';

interface ThemeSwitcherModalProps {
  open: boolean;
  onClose: () => void;
  onSelectUniverse: (id: UniverseId, companionId?: string) => void;
  onToggleCustomCursor: (enabled: boolean) => void;
  onToggleChiptune: (enabled: boolean) => void;
  onToggleSfx?: (enabled: boolean) => void;
  onToggleAmbient3d?: (enabled: boolean) => void;
}

export const ThemeSwitcherModal: React.FC<ThemeSwitcherModalProps> = ({
  open,
  onClose,
  onSelectUniverse,
  onToggleCustomCursor,
  onToggleChiptune,
  onToggleSfx,
  onToggleAmbient3d,
}) => {
  const {
    theme,
    companion,
    customCursorEnabled,
    chiptuneAudioEnabled,
    sfxEnabled,
    ambient3dEnabled,
    setSfxEnabled,
    setAmbient3dEnabled,
    triggerWow,
    playThemeTapSound,
  } = useTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Universe Switcher"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.42)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-4 px-6 py-4 border-b shrink-0"
              style={{ borderColor: 'var(--era-border)' }}
            >
              <div>
                <h2 className="text-xl font-bold era-display">Switch Your Universe</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                  Change themes anytime — your goals, habits, and profile stay completely intact.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close universe switcher"
                className="p-2 rounded-lg hover:opacity-80"
                style={{ backgroundColor: 'var(--era-surface-alt)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive Controls Strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b shrink-0"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    onToggleCustomCursor(!customCursorEnabled);
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: customCursorEnabled ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: customCursorEnabled ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                    borderRadius: 'var(--era-radius-button)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                  Desktop Cursor: {customCursorEnabled ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !sfxEnabled;
                    if (onToggleSfx) {
                      onToggleSfx(next);
                    } else {
                      setSfxEnabled(next);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: sfxEnabled ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: sfxEnabled ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                    borderRadius: 'var(--era-radius-button)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  Sound Effects: {sfxEnabled ? 'On' : 'Muted'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    const next = !ambient3dEnabled;
                    if (onToggleAmbient3d) {
                      onToggleAmbient3d(next);
                    } else {
                      setAmbient3dEnabled(next);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: ambient3dEnabled ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: ambient3dEnabled ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                    borderRadius: 'var(--era-radius-button)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <Box className="w-3.5 h-3.5" />
                  3D Ambient: {ambient3dEnabled ? 'On' : 'Off'}
                </button>

                {theme.hasChiptuneAudio && (
                  <button
                    type="button"
                    onClick={() => onToggleChiptune(!chiptuneAudioEnabled)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: chiptuneAudioEnabled
                        ? 'var(--era-accent)'
                        : 'var(--era-surface)',
                      color: chiptuneAudioEnabled
                        ? 'var(--era-accent-text)'
                        : 'var(--era-text-primary)',
                      borderRadius: 'var(--era-radius-button)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    {chiptuneAudioEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    Chiptune: {chiptuneAudioEnabled ? 'On' : 'Off'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => triggerWow()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Preview Celebration
              </button>
            </div>

            {/* 10-Theme Grid */}
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {UNIVERSE_LIST.map((item) => {
                const isActive = item.id === theme.id;
                const defaultComp = item.companions[0];

                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col justify-between gap-3 transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                      border: isActive
                        ? '2px solid var(--era-accent)'
                        : '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playThemeTapSound();
                        onSelectUniverse(item.id, item.defaultCompanionId);
                      }}
                      className="text-left w-full space-y-2.5"
                    >
                      <div
                        className="h-14 w-full rounded-lg flex items-center justify-between px-3.5"
                        style={{ background: item.previewGradient }}
                      >
                        <div className="flex items-center gap-2.5">
                          <CompanionAvatar companionId={defaultComp.id} size={34} />
                          <div>
                            <p className="text-sm font-bold text-white drop-shadow-xs">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-white/85">
                              {defaultComp.name} · {item.cursor.label}
                            </p>
                          </div>
                        </div>
                        {isActive && (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white text-slate-900">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>

                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--era-text-secondary)' }}
                      >
                        {item.tagline}
                      </p>

                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {item.vocabulary.keywords.join(' · ')}
                      </p>
                    </button>

                    {/* Archetype choices when active & theme supports multiple companions */}
                    {isActive && item.companions.length > 1 && (
                      <div
                        className="pt-2.5 border-t flex flex-wrap items-center gap-1.5"
                        style={{ borderColor: 'var(--era-border)' }}
                      >
                        <span className="text-[11px] mr-1" style={{ color: 'var(--era-text-muted)' }}>
                          Companion:
                        </span>
                        {item.companions.map((arch) => {
                          const selectedArch = arch.id === companion.id;
                          return (
                            <button
                              key={arch.id}
                              type="button"
                              onClick={() => onSelectUniverse(item.id, arch.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
                              style={{
                                backgroundColor: selectedArch
                                  ? 'var(--era-accent)'
                                  : 'var(--era-surface)',
                                color: selectedArch
                                  ? 'var(--era-accent-text)'
                                  : 'var(--era-text-primary)',
                                borderRadius: 'var(--era-radius-button)',
                                border: '1px solid var(--era-border)',
                              }}
                            >
                              {arch.name} ({arch.role})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
