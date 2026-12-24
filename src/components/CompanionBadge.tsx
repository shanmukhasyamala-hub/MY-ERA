import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Palette, Sparkles, X } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { CompanionAvatar } from './CompanionAvatar';
import { CompanionChatDrawer } from './CompanionChatDrawer';

interface CompanionBadgeProps {
  onOpenThemeSwitcher: () => void;
  onOpenSettings?: () => void;
  onSelectArchetype?: (archetypeId: string) => void;
  externalExpandSignal?: number;
  bottomOffsetClass?: string;
}

export const CompanionBadge: React.FC<CompanionBadgeProps> = ({
  onOpenThemeSwitcher,
  onOpenSettings,
  onSelectArchetype,
  externalExpandSignal = 0,
  bottomOffsetClass = 'bottom-5 right-5',
}) => {
  const { theme, companion, setCompanionArchetype, triggerWow, playThemeTapSound } = useTheme();
  const { user, emailVerificationPending } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const draggingRef = useRef(false);

  const isWorkspaceAuthenticated = Boolean(user && !emailVerificationPending);

  useEffect(() => {
    if (externalExpandSignal > 0) {
      setExpanded(true);
    }
  }, [externalExpandSignal]);

  const activeTip = companion.tips[tipIndex % companion.tips.length] || companion.greeting;

  const handleToggle = () => {
    if (draggingRef.current) {
      draggingRef.current = false;
      return;
    }
    playThemeTapSound();
    setExpanded((prev) => !prev);
  };

  const handleNextTip = () => {
    playThemeTapSound();
    setTipIndex((i) => (i + 1) % companion.tips.length);
  };

  const handleArchetypeSwitch = (id: string) => {
    playThemeTapSound();
    setCompanionArchetype(id);
    onSelectArchetype?.(id);
  };

  return (
    <>
      {/* Compact, Theme-Styled Gemini AI Companion Chat Drawer (opens without leaving current page) */}
      <AnimatePresence>
        {expanded && isWorkspaceAuthenticated && (
          <CompanionChatDrawer
            onClose={() => setExpanded(false)}
            onOpenThemeSwitcher={onOpenThemeSwitcher}
            onOpenSettings={onOpenSettings}
            onSelectArchetype={onSelectArchetype}
          />
        )}
      </AnimatePresence>

      {/* Unified Fixed Floating Right-Side Panel (even before sign-in on Universe Select / Onboarding) */}
      <AnimatePresence>
        {expanded && !isWorkspaceAuthenticated && (
          <motion.aside
            initial={{ opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label={`${companion.name} Companion Panel`}
            className="p-5 flex flex-col justify-between overflow-y-auto"
            style={{
              position: 'fixed',
              right: '24px',
              top: '88px',
              bottom: '96px',
              width: '380px',
              maxWidth: 'calc(100vw - 32px)',
              zIndex: 60,
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border:
                theme.id === 'comic-heroes'
                  ? '2.5px solid #0f172a'
                  : '1.5px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
              boxShadow: 'var(--era-card-shadow)',
            }}
          >
            <div>
              <div className="flex items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--era-border)' }}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <CompanionAvatar companionId={companion.id} size={42} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold truncate">{companion.name}</p>
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--era-accent)',
                          color: 'var(--era-accent-text)',
                        }}
                      >
                        AI
                      </span>
                    </div>
                    <p className="text-xs truncate" style={{ color: 'var(--era-text-muted)' }}>
                      {companion.role} · {theme.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close companion panel"
                  className="p-1.5 rounded-md hover:opacity-80 transition-opacity"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                className="mt-4 p-4"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  {activeTip}
                </p>
              </div>

              {/* Selectable archetypes for Comic Heroes & Cat & Mouse Chase */}
              {theme.companions.length > 1 && (
                <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--era-border)' }}>
                  <p className="text-xs font-medium mb-2" style={{ color: 'var(--era-text-muted)' }}>
                    Switch companion voice
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {theme.companions.map((arch) => {
                      const isSelected = arch.id === companion.id;
                      return (
                        <button
                          key={arch.id}
                          type="button"
                          onClick={() => handleArchetypeSwitch(arch.id)}
                          className="px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
                          style={{
                            backgroundColor: isSelected
                              ? 'var(--era-accent)'
                              : 'var(--era-surface-alt)',
                            color: isSelected
                              ? 'var(--era-accent-text)'
                              : 'var(--era-text-primary)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          {arch.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t flex items-center gap-2" style={{ borderColor: 'var(--era-border)' }}>
              <button
                type="button"
                onClick={handleNextTip}
                className="flex-1 px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  borderRadius: 'var(--era-radius-button)',
                  border: '1px solid var(--era-border)',
                }}
              >
                Next Tip
              </button>
              <button
                type="button"
                onClick={() => triggerWow()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Celebrate
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenThemeSwitcher();
                }}
                aria-label="Open universe switcher"
                className="p-2 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  borderRadius: 'var(--era-radius-button)',
                  border: '1px solid var(--era-border)',
                }}
              >
                <Palette className="w-4 h-4" />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Draggable Floating Character Badge */}
      <motion.div
        drag
        dragMomentum={false}
        dragElastic={0.08}
        onDragStart={() => {
          draggingRef.current = false;
        }}
        onDrag={(_event, info) => {
          if (Math.hypot(info.offset.x, info.offset.y) > 6) {
            draggingRef.current = true;
          }
        }}
        onDragEnd={() => {
          if (draggingRef.current) {
            window.setTimeout(() => {
              draggingRef.current = false;
            }, 90);
          }
        }}
        className={`fixed ${bottomOffsetClass} z-40 select-none`}
        style={{ touchAction: 'none' }}
      >

        {/* Compact Circular Draggable Floating Companion Icon (never overlaps cards or Workout Timer) */}
        <button
          type="button"
          onClick={handleToggle}
          aria-label={
            isWorkspaceAuthenticated
              ? `Chat with ${companion.name} AI Companion`
              : `Open ${companion.name} guide`
          }
          className="relative w-13 h-13 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          style={{
            backgroundColor: 'var(--era-surface)',
            color: 'var(--era-text-primary)',
            border: expanded
              ? '2.5px solid var(--era-accent)'
              : theme.id === 'comic-heroes'
                ? '2.5px solid #0f172a'
                : '2px solid var(--era-border-strong)',
            boxShadow: 'var(--era-card-shadow)',
          }}
          title={
            isWorkspaceAuthenticated
              ? `${companion.name} · Drag to move or click to chat`
              : `${companion.name} · Drag to move or click to preview`
          }
        >
          <CompanionAvatar companionId={companion.id} size={38} />
          {isWorkspaceAuthenticated && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                border: '1.5px solid var(--era-surface)',
              }}
            >
              <MessageSquare className="w-2.5 h-2.5" />
            </span>
          )}
        </button>
      </motion.div>
    </>
  );
};
