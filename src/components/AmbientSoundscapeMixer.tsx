import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Headphones,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import {
  AmbientSoundscapeEngine,
  DEFAULT_FOCUS_TRACKS,
  UNIVERSE_SOUNDSCAPES,
  getSavedAmbientVolume,
  saveAmbientVolume,
} from '../services/ambientAudioService';
import {
  deleteCustomFocusTrack,
  getSavedFocusLoop,
  getSavedFocusTrackId,
  isSupportedAudioFile,
  listCustomFocusTracks,
  saveCustomFocusTrack,
  saveFocusLoop,
  saveFocusTrackId,
  type CustomFocusTrackMeta,
} from '../services/focusTracksStorage';

interface AmbientSoundscapeMixerProps {
  compact?: boolean;
}

export const AmbientSoundscapeMixer: React.FC<AmbientSoundscapeMixerProps> = ({
  compact = false,
}) => {
  const { theme } = useTheme();
  const themePreset = UNIVERSE_SOUNDSCAPES[theme.id];

  // Muted by default on mount; remembers user volume, loop, and selected track preference
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(() => getSavedAmbientVolume());
  const [loop, setLoop] = useState<boolean>(() => getSavedFocusLoop());
  const [selectedTrackId, setSelectedTrackId] = useState<string>(() => getSavedFocusTrackId());
  const [customTracks, setCustomTracks] = useState<CustomFocusTrackMeta[]>([]);
  const [expanded, setExpanded] = useState(!compact);

  // Upload Your Own Track inline composer
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const engineRef = useRef<AmbientSoundscapeEngine | null>(null);

  useEffect(() => {
    const engine = new AmbientSoundscapeEngine();
    engine.setLoop(loop);
    engine.setOnEnded(() => setIsPlaying(false));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate persisted user-uploaded tracks from IndexedDB
  useEffect(() => {
    let active = true;
    void listCustomFocusTracks().then((tracks) => {
      if (!active) return;
      setCustomTracks(tracks);
      // If previously selected custom track was deleted, gracefully fall back to default #1
      setSelectedTrackId((prev) => {
        if (prev.startsWith('custom_') && !tracks.some((t) => t.id === prev)) {
          saveFocusTrackId('lofi-rain-keys');
          return 'lofi-rain-keys';
        }
        return prev;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Seamlessly switch theme soundscape if user is on 'theme-auto' and changes universe
  useEffect(() => {
    if (isPlaying && selectedTrackId === 'theme-auto' && engineRef.current) {
      void engineRef.current.startFocusTrack('theme-auto', theme.id, volume, loop);
    }
  }, [theme.id, isPlaying, selectedTrackId, volume, loop]);

  const activeTrackLabel = useMemo(() => {
    if (selectedTrackId === 'theme-auto') {
      return { title: themePreset.label, subtitle: themePreset.subtitle };
    }
    const builtIn = DEFAULT_FOCUS_TRACKS.find((t) => t.id === selectedTrackId);
    if (builtIn) {
      return { title: builtIn.label, subtitle: builtIn.subtitle };
    }
    const custom = customTracks.find((t) => t.id === selectedTrackId);
    if (custom) {
      return { title: custom.title, subtitle: 'Uploaded Focus Track (Saved Locally)' };
    }
    return { title: DEFAULT_FOCUS_TRACKS[0].label, subtitle: DEFAULT_FOCUS_TRACKS[0].subtitle };
  }, [selectedTrackId, themePreset, customTracks]);

  const togglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      const ok = await engine.startFocusTrack(selectedTrackId, theme.id, volume, loop);
      setIsPlaying(ok);
    }
  };

  const handleSelectTrack = async (trackId: string, autoPlay = true) => {
    setSelectedTrackId(trackId);
    saveFocusTrackId(trackId);
    const engine = engineRef.current;
    if (!engine) return;
    if (autoPlay || isPlaying) {
      const ok = await engine.startFocusTrack(trackId, theme.id, volume, loop);
      setIsPlaying(ok);
    }
  };

  const handleToggleLoop = () => {
    const next = !loop;
    setLoop(next);
    saveFocusLoop(next);
    engineRef.current?.setLoop(next);
  };

  const handleVolumeChange = (nextVal: number) => {
    setVolume(nextVal);
    saveAmbientVolume(nextVal);
    engineRef.current?.setVolume(nextVal);
  };

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    if (!isSupportedAudioFile(file)) {
      setUploadError('Please select an .mp3, .wav, .m4a, .ogg, or .webm audio file.');
      return;
    }
    setPendingFile(file);
    if (!customTitle.trim()) {
      setCustomTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 60));
    }
    setUploadOpen(true);
  };

  const handleSaveUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile || uploading) return;
    setUploading(true);
    setUploadError('');
    try {
      const meta = await saveCustomFocusTrack(pendingFile, customTitle);
      setCustomTracks((prev) => [meta, ...prev]);
      setPendingFile(null);
      setCustomTitle('');
      setUploadOpen(false);
      await handleSelectTrack(meta.id, true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not save audio file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCustomTrack = async (trackId: string) => {
    await deleteCustomFocusTrack(trackId);
    setCustomTracks((prev) => prev.filter((t) => t.id !== trackId));
    if (selectedTrackId === trackId) {
      engineRef.current?.stop();
      setIsPlaying(false);
      setSelectedTrackId('lofi-rain-keys');
      saveFocusTrackId('lofi-rain-keys');
    }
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
      {/* Hidden audio upload input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
        onChange={handleFileChosen}
        className="hidden"
      />

      {/* Top Row: Active Track Header + Play/Pause Button */}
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
              Focus Tracks · {activeTrackLabel.title}
            </p>
            {!compact && (
              <p className="text-[10px] truncate" style={{ color: 'var(--era-text-muted)' }}>
                {activeTrackLabel.subtitle}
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
          aria-label={isPlaying ? 'Pause focus track' : 'Play focus track'}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold shrink-0 transition-colors"
          style={{
            backgroundColor: isPlaying ? 'var(--era-accent)' : 'var(--era-surface)',
            color: isPlaying ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
            border: '1px solid var(--era-border)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          {isPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'Playing' : 'Play'}</span>
        </button>
      </div>

      {/* Expanded Audio Drawer: Volume, Loop, 5 Built-In Curated Tracks + Custom Audio Upload */}
      {expanded && (
        <div className="space-y-2.5 pt-1 border-t" style={{ borderColor: 'var(--era-border)' }}>
          {/* Volume & Loop Row */}
          <div className="flex items-center gap-2">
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
              aria-label="Focus track volume"
              className="flex-1 h-1.5 cursor-pointer"
              style={{ accentColor: 'var(--era-accent)' }}
            />
            <span
              className="text-[10px] font-bold era-mono tabular-nums w-8 text-right shrink-0"
              style={{ color: 'var(--era-text-secondary)' }}
            >
              {Math.round(volume * 100)}%
            </span>
            <button
              type="button"
              onClick={handleToggleLoop}
              title={loop ? 'Loop enabled' : 'Loop disabled'}
              aria-label={loop ? 'Disable loop' : 'Enable loop'}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold shrink-0"
              style={{
                backgroundColor: loop ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                color: loop ? 'var(--era-accent)' : 'var(--era-text-muted)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Repeat className="w-3 h-3" />
              Loop
            </button>
          </div>

          {/* Built-In Curated Focus Tracks (5 Defaults + Theme Auto) */}
          <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
            {DEFAULT_FOCUS_TRACKS.map((track) => {
              const active = selectedTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => void handleSelectTrack(track.id, true)}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                    border: active
                      ? '1px solid var(--era-accent)'
                      : '1px solid var(--era-border)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          active && isPlaying ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color:
                          active && isPlaying
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                      }}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-2.5 h-2.5" />
                      ) : (
                        <Play className="w-2.5 h-2.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold truncate leading-tight">{track.label}</p>
                      <p
                        className="text-[9.5px] truncate leading-tight"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        {track.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Existing Theme Auto-Matched Soundscape (Preserved!) */}
            <button
              type="button"
              onClick={() => void handleSelectTrack('theme-auto', true)}
              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors"
              style={{
                backgroundColor:
                  selectedTrackId === 'theme-auto'
                    ? 'var(--era-accent-soft)'
                    : 'var(--era-surface)',
                border:
                  selectedTrackId === 'theme-auto'
                    ? '1px solid var(--era-accent)'
                    : '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor:
                      selectedTrackId === 'theme-auto' && isPlaying
                        ? 'var(--era-accent)'
                        : 'var(--era-surface-alt)',
                    color:
                      selectedTrackId === 'theme-auto' && isPlaying
                        ? 'var(--era-accent-text)'
                        : 'var(--era-text-secondary)',
                  }}
                >
                  {selectedTrackId === 'theme-auto' && isPlaying ? (
                    <Pause className="w-2.5 h-2.5" />
                  ) : (
                    <Play className="w-2.5 h-2.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold truncate leading-tight">
                    Theme Sound · {themePreset.label}
                  </p>
                  <p
                    className="text-[9.5px] truncate leading-tight"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    {themePreset.subtitle}
                  </p>
                </div>
              </div>
            </button>

            {/* User-Uploaded Custom Focus Tracks (with Delete button ONLY on uploaded tracks) */}
            {customTracks.map((track) => {
              const active = selectedTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg"
                  style={{
                    backgroundColor: active ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                    border: active
                      ? '1px solid var(--era-accent)'
                      : '1px solid var(--era-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void handleSelectTrack(track.id, true)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          active && isPlaying ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color:
                          active && isPlaying
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                      }}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-2.5 h-2.5" />
                      ) : (
                        <Music className="w-2.5 h-2.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold truncate leading-tight">{track.title}</p>
                      <p
                        className="text-[9.5px] truncate leading-tight"
                        style={{ color: 'var(--era-text-muted)' }}
                      >
                        My Uploaded Track
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomTrack(track.id)}
                    aria-label={`Delete ${track.title}`}
                    title="Delete uploaded track"
                    className="p-1 rounded hover:opacity-80 shrink-0"
                    style={{ color: 'var(--era-danger)' }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Upload Your Own Focus Track CTA & Inline Form */}
          {uploadOpen ? (
            <form
              onSubmit={(e) => void handleSaveUpload(e)}
              className="p-2.5 rounded-lg space-y-2"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border-strong)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Upload Focus Track
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUploadOpen(false);
                    setPendingFile(null);
                    setUploadError('');
                  }}
                  aria-label="Cancel upload"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-1.5 px-2.5 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-accent)',
                  border: '1px dashed var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Upload className="w-3 h-3" />
                {pendingFile
                  ? `${pendingFile.name} (${(pendingFile.size / (1024 * 1024)).toFixed(1)} MB)`
                  : 'Choose .mp3, .wav, .m4a, .ogg or .webm'}
              </button>

              <input
                type="text"
                maxLength={60}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Track title (e.g. Late Night Study Mix)"
                className="w-full px-2.5 py-1.5 text-[11px] outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />

              {uploadError && (
                <p className="text-[10px] font-semibold" style={{ color: 'var(--era-danger)' }}>
                  {uploadError}
                </p>
              )}

              <button
                type="submit"
                disabled={!pendingFile || uploading}
                className="w-full py-1.5 text-[11px] font-bold disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {uploading ? 'Saving Track...' : 'Save & Play Track'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setUploadError('');
                setUploadOpen(true);
                fileInputRef.current?.click();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-[11px] font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--era-surface)',
                color: 'var(--era-accent)',
                border: '1px dashed var(--era-accent)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Upload Your Own Focus Track
            </button>
          )}
        </div>
      )}
    </div>
  );
};
