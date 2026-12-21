import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_UNIVERSE_ID,
  getCompanionForTheme,
  getThemeConfig,
} from '../themes/themeConfig';
import { playThemeCelebration, playThemeTap } from '../services/soundService';
import type { CompanionArchetype, ThemeConfig, ToastNotification, UniverseId } from '../types';

const LOCAL_UNIVERSE_KEY = 'my_era_selected_universe';
const LOCAL_COMPANION_KEY = 'my_era_companion_archetype';
const LOCAL_CURSOR_KEY = 'my_era_custom_cursor';
const LOCAL_CHIPTUNE_KEY = 'my_era_chiptune_audio';
const LOCAL_SFX_KEY = 'my_era_sfx_enabled';
const LOCAL_AMBIENT_3D_KEY = 'my_era_ambient_3d';

interface ThemeContextValue {
  universeId: UniverseId;
  theme: ThemeConfig;
  companion: CompanionArchetype;
  customCursorEnabled: boolean;
  chiptuneAudioEnabled: boolean;
  sfxEnabled: boolean;
  ambient3dEnabled: boolean;
  wowTriggerKey: number;
  toasts: ToastNotification[];
  setUniverse: (id: UniverseId, options?: { silent?: boolean }) => void;
  setCompanionArchetype: (archetypeId: string) => void;
  setCustomCursorEnabled: (enabled: boolean) => void;
  setChiptuneAudioEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setAmbient3dEnabled: (enabled: boolean) => void;
  triggerWow: (customTitle?: string, customSubtitle?: string) => void;
  playThemeTapSound: () => void;
  notify: (
    title: string,
    message?: string,
    tone?: ToastNotification['tone'],
    undo?: { label?: string; onUndo: () => void | Promise<void> }
  ) => void;
  dismissToast: (id: string) => void;
  wowCustomTitle: string | null;
  wowCustomSubtitle: string | null;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredUniverse(): UniverseId {
  if (typeof window === 'undefined') return DEFAULT_UNIVERSE_ID;
  const raw = window.localStorage.getItem(LOCAL_UNIVERSE_KEY);
  return getThemeConfig(raw).id;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [universeId, setUniverseId] = useState<UniverseId>(readStoredUniverse);
  const [companionId, setCompanionId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(LOCAL_COMPANION_KEY) || '';
  });
  const [customCursorEnabled, setCustomCursorState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const raw = window.localStorage.getItem(LOCAL_CURSOR_KEY);
    return raw === null ? true : raw === 'true';
  });
  // Optional audio SFX & Chiptune are strictly MUTED by default
  const [chiptuneAudioEnabled, setChiptuneAudioState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(LOCAL_CHIPTUNE_KEY) === 'true';
  });
  const [sfxEnabled, setSfxState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(LOCAL_SFX_KEY) === 'true';
  });
  const [ambient3dEnabled, setAmbient3dState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const raw = window.localStorage.getItem(LOCAL_AMBIENT_3D_KEY);
    return raw === null ? true : raw === 'true';
  });
  const [wowTriggerKey, setWowTriggerKey] = useState(0);
  const [wowCustomTitle, setWowCustomTitle] = useState<string | null>(null);
  const [wowCustomSubtitle, setWowCustomSubtitle] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const universeIdRef = useRef<UniverseId>(universeId);
  const companionIdRef = useRef<string>(companionId);
  useEffect(() => {
    universeIdRef.current = universeId;
  }, [universeId]);
  useEffect(() => {
    companionIdRef.current = companionId;
  }, [companionId]);

  const theme = useMemo(() => getThemeConfig(universeId), [universeId]);
  const companion = useMemo(
    () => getCompanionForTheme(theme, companionId),
    [theme, companionId]
  );

  // Apply CSS custom properties, data-theme attribute, and custom cursor to document root
  useEffect(() => {
    const root = document.documentElement;
    const p = theme.palette;
    const cursorValue = `${theme.cursor.svgDataUri} ${theme.cursor.hotspotX} ${theme.cursor.hotspotY}, auto`;

    root.dataset.theme = theme.id;
    root.dataset.themeMode = p.isDark ? 'dark' : 'light';

    // Core --era-* tokens
    root.style.setProperty('--era-canvas', p.canvas);
    root.style.setProperty('--era-surface', p.surface);
    root.style.setProperty('--era-surface-alt', p.surfaceAlt);
    root.style.setProperty('--era-border', p.border);
    root.style.setProperty('--era-border-strong', p.borderStrong);
    root.style.setProperty('--era-text-primary', p.textPrimary);
    root.style.setProperty('--era-text-secondary', p.textSecondary);
    root.style.setProperty('--era-text-muted', p.textMuted);
    root.style.setProperty('--era-accent', p.accent);
    root.style.setProperty('--era-accent-hover', p.accentHover);
    root.style.setProperty('--era-accent-text', p.accentText);
    root.style.setProperty('--era-accent-soft', p.accentSoft);
    root.style.setProperty('--era-secondary', p.secondary);
    root.style.setProperty('--era-success', p.success);
    root.style.setProperty('--era-warning', p.warning);
    root.style.setProperty('--era-danger', p.danger);
    root.style.setProperty('--era-header-bg', p.headerBg);
    root.style.setProperty('--era-header-text', p.headerText);
    root.style.setProperty('--era-header-muted', p.headerMuted);
    root.style.setProperty('--era-dock-bg', p.dockBg);
    root.style.setProperty('--era-dock-border', p.dockBorder);
    root.style.setProperty('--era-dock-text', p.dockText);
    root.style.setProperty('--era-card-shadow', p.cardShadow);
    root.style.setProperty('--era-scene-bg', p.sceneBg);
    root.style.setProperty('--era-font-display', theme.fonts.display);
    root.style.setProperty('--era-font-body', theme.fonts.body);
    root.style.setProperty('--era-font-mono', theme.fonts.mono);
    root.style.setProperty('--era-radius-card', theme.radius.card);
    root.style.setProperty('--era-radius-button', theme.radius.button);
    root.style.setProperty('--era-radius-input', theme.radius.input);
    root.style.setProperty('--era-cursor', cursorValue);

    // Unified design token aliases across ALL inner pages
    root.style.setProperty('--bg-scene', p.sceneBg);
    root.style.setProperty('--card-bg', p.surface);
    root.style.setProperty('--card-border', p.borderStrong);
    root.style.setProperty('--card-shadow', p.cardShadow);
    root.style.setProperty('--text-primary', p.textPrimary);
    root.style.setProperty('--text-muted', p.textMuted);
    root.style.setProperty('--accent-primary', p.accent);
    root.style.setProperty('--accent-secondary', p.secondary);
    root.style.setProperty('--font-heading', theme.fonts.display);
    root.style.setProperty('--font-body', theme.fonts.body);
    root.style.setProperty('--radius', theme.radius.card);
    root.style.setProperty('--btn-style', theme.buttonStyle);
    root.style.setProperty('--dock-bg', p.dockBg);
    root.style.setProperty('--cursor-icon', cursorValue);

    if (customCursorEnabled) {
      document.body.classList.add('era-custom-cursor-active');
    } else {
      document.body.classList.remove('era-custom-cursor-active');
    }
  }, [theme, customCursorEnabled]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      title: string,
      message?: string,
      tone: ToastNotification['tone'] = 'info',
      undo?: { label?: string; onUndo: () => void | Promise<void> }
    ) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          title,
          message,
          tone,
          undoLabel: undo?.label || (undo ? 'Undo' : undefined),
          onUndo: undo?.onUndo,
        },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, undo ? 6500 : 4200);
    },
    []
  );

  const setUniverse = useCallback(
    (id: UniverseId, options?: { silent?: boolean }) => {
      const next = getThemeConfig(id);
      setUniverseId(next.id);
      universeIdRef.current = next.id;
      window.localStorage.setItem(LOCAL_UNIVERSE_KEY, next.id);
      if (!next.companions.some((c) => c.id === companionIdRef.current)) {
        setCompanionId(next.defaultCompanionId);
        companionIdRef.current = next.defaultCompanionId;
        window.localStorage.setItem(LOCAL_COMPANION_KEY, next.defaultCompanionId);
      }
      if (!options?.silent) {
        notify(`Switched to ${next.name}`, next.eraLabel, 'info');
      }
    },
    [notify]
  );

  const setCompanionArchetype = useCallback((archetypeId: string) => {
    setCompanionId(archetypeId);
    companionIdRef.current = archetypeId;
    window.localStorage.setItem(LOCAL_COMPANION_KEY, archetypeId);
  }, []);

  const setCustomCursorEnabled = useCallback((enabled: boolean) => {
    setCustomCursorState(enabled);
    window.localStorage.setItem(LOCAL_CURSOR_KEY, String(enabled));
  }, []);

  const setChiptuneAudioEnabled = useCallback(
    (enabled: boolean) => {
      setChiptuneAudioState(enabled);
      window.localStorage.setItem(LOCAL_CHIPTUNE_KEY, String(enabled));
      if (enabled) {
        playThemeTap('retro-arcade');
      }
    },
    []
  );

  const setSfxEnabled = useCallback((enabled: boolean) => {
    setSfxState(enabled);
    window.localStorage.setItem(LOCAL_SFX_KEY, String(enabled));
    if (enabled) {
      playThemeTap(universeIdRef.current);
    }
  }, []);

  const setAmbient3dEnabled = useCallback((enabled: boolean) => {
    setAmbient3dState(enabled);
    window.localStorage.setItem(LOCAL_AMBIENT_3D_KEY, String(enabled));
  }, []);

  const playThemeTapSound = useCallback(() => {
    if (sfxEnabled || (universeId === 'retro-arcade' && chiptuneAudioEnabled)) {
      playThemeTap(universeId);
    }
  }, [universeId, sfxEnabled, chiptuneAudioEnabled]);

  const triggerWow = useCallback(
    (customTitle?: string, customSubtitle?: string) => {
      setWowCustomTitle(customTitle || null);
      setWowCustomSubtitle(customSubtitle || null);
      setWowTriggerKey((k) => k + 1);
      if (sfxEnabled || (universeId === 'retro-arcade' && chiptuneAudioEnabled)) {
        playThemeCelebration(universeId);
      }
    },
    [universeId, sfxEnabled, chiptuneAudioEnabled]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      universeId,
      theme,
      companion,
      customCursorEnabled,
      chiptuneAudioEnabled,
      sfxEnabled,
      ambient3dEnabled,
      wowTriggerKey,
      wowCustomTitle,
      wowCustomSubtitle,
      toasts,
      setUniverse,
      setCompanionArchetype,
      setCustomCursorEnabled,
      setChiptuneAudioEnabled,
      setSfxEnabled,
      setAmbient3dEnabled,
      triggerWow,
      playThemeTapSound,
      notify,
      dismissToast,
    }),
    [
      universeId,
      theme,
      companion,
      customCursorEnabled,
      chiptuneAudioEnabled,
      sfxEnabled,
      ambient3dEnabled,
      wowTriggerKey,
      wowCustomTitle,
      wowCustomSubtitle,
      toasts,
      setUniverse,
      setCompanionArchetype,
      setCustomCursorEnabled,
      setChiptuneAudioEnabled,
      setSfxEnabled,
      setAmbient3dEnabled,
      triggerWow,
      playThemeTapSound,
      notify,
      dismissToast,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
