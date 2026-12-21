import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Headphones, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import {
  AmbientSoundscapeEngine,
  UNIVERSE_SOUNDSCAPES,
  getSavedAmbientVolume,
  saveAmbientVolume,
} from '../services/ambientAudioService';

interface AmbientSoundscapeMixerProps {
  compact?: boolean;
}

export const AmbientSoundscapeMixer: React.FC<AmbientSoundscapeMixerProps> = ({
  compact = false,
}) => {
  const { theme } = useTheme();
  const preset = UNIVERSE_SOUNDSCAPES[theme.id];

  // Muted by default on mount; remembers user volume preference
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(() => getSavedAmbientVolume());
  const [expanded, setExpanded] = useState(!compact);

  const engineRef = useRef<AmbientSoundscapeEngine | null>(null);

  useEffect(() => {
    const engine = new AmbientSoundscapeEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Seamlessly switch soundscape if user changes universe while ambient audio is playing
  useEffect(() => {
    if (isPlaying && engineRef.current) {
      void engineRef.current.start(theme.id, volume);
    }
  }, [theme.id, isPlaying, volume]);

  const togglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      await engine.start(theme.id, volume);
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (nextVal: number) => {
    setVolume(nextVal);
    saveAmbientVolume(nextVal);
    engineRef.current?.setVolume(nextVal);
  };

  return (
    <div
      className={compact ? 'px-2.5 py-2 space-y-2' : 'p-3 space-y-2.5'}
      style={{
        backgroundColor: 'var(--era-surface-alt)',
        border: isPlaying
          ? '1px solid var(--era-accent)'
          : '1px solid var(--era-border)',
        borderRadius: 'var(--era-radius-input)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex items-center gap-2 min-w-0 text-left flex-1"
          aria-expanded={expanded}
        >
          <Headphones
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: isPlaying ? 'var(--era-accent)' : 'var(--era-text-muted)' }}
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold truncate leading-tight">
              Ambient Focus · {preset.label}
            </p>
            {!compact && (
              <p className="text-[10px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                {preset.subtitle}
              </p>
            )}
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 transition-transform ${
              expanded ? 'rotate-180' : ''
            }`}
            style={{ color: 'var(--era-text-muted)' }}
          />
        </button>

        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={isPlaying ? 'Mute ambient soundscape' : 'Play ambient soundscape'}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold shrink-0 transition-colors"
          style={{
            backgroundColor: isPlaying ? 'var(--era-accent)' : 'var(--era-surface)',
            color: isPlaying ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
            border: '1px solid var(--era-border)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          {isPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'On' : 'Muted'}</span>
        </button>
      </div>

      {expanded && (
        <div className="flex items-center gap-2.5 pt-0.5">
          <span
            className="text-[10px] font-semibold shrink-0"
            style={{ color: 'var(--era-text-muted)' }}
          >
            Vol
          </span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            aria-label="Ambient soundscape volume"
            className="flex-1 h-1.5 cursor-pointer"
            style={{ accentColor: 'var(--era-accent)' }}
          />
          <span
            className="text-[10px] font-bold era-mono tabular-nums w-8 text-right shrink-0"
            style={{ color: 'var(--era-text-secondary)' }}
          >
            {Math.round(volume * 100)}%
          </span>
        </div>
      )}
    </div>
  );
};
