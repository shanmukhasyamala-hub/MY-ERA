import React from 'react';
import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import type { VoiceRecorderStatus } from '../hooks/useVoiceNoteRecorder';

interface VoiceNoteControlsProps {
  status: VoiceRecorderStatus;
  formattedTime: string;
  compact?: boolean;
  idleLabel?: string;
  stopLabel?: string;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStopAndSave: () => void;
  onDiscard: () => void;
}

/**
 * Theme-adaptive Brain Voice Note recorder control bar with:
 * - Idle: Record button
 * - Recording / Paused: live pulsing Recording or amber Paused indicator + accurate timer + Pause/Resume + Stop & Save + Discard
 */
export const VoiceNoteControls: React.FC<VoiceNoteControlsProps> = ({
  status,
  formattedTime,
  compact = false,
  idleLabel = 'Voice Note',
  stopLabel = 'Stop & Save',
  onStart,
  onPause,
  onResume,
  onStopAndSave,
  onDiscard,
}) => {
  const padClass = compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs';

  if (status === 'idle') {
    return (
      <button
        type="button"
        onClick={onStart}
        className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap transition-opacity hover:opacity-90 ${padClass}`}
        style={{
          backgroundColor: 'var(--era-surface-alt)',
          color: 'var(--era-text-primary)',
          border: '1px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        <Mic className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
        {idleLabel}
      </button>
    );
  }

  const isRecording = status === 'recording';

  return (
    <div
      className="inline-flex flex-wrap items-center gap-1.5 p-1"
      style={{
        backgroundColor: 'var(--era-surface-alt)',
        border: isRecording
          ? '1px solid var(--era-danger)'
          : '1px solid rgba(217, 119, 6, 0.7)',
        borderRadius: 'var(--era-radius-button)',
      }}
    >
      {/* Subtle Live Status Badge + Accurate Timer */}
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-bold era-mono"
        style={{
          color: isRecording ? 'var(--era-danger)' : '#D97706',
        }}
      >
        <span
          className={`w-2 h-2 rounded-full ${isRecording ? 'animate-pulse' : ''}`}
          style={{
            backgroundColor: isRecording ? 'var(--era-danger)' : '#D97706',
          }}
        />
        {isRecording ? 'Rec' : 'Paused'} {formattedTime}
      </span>

      {/* Pause / Resume Toggle */}
      <button
        type="button"
        onClick={isRecording ? onPause : onResume}
        title={isRecording ? 'Pause recording without starting a new note' : 'Resume recording into this same note'}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-opacity hover:opacity-90"
        style={{
          backgroundColor: isRecording ? 'rgba(217, 119, 6, 0.16)' : 'var(--era-accent)',
          color: isRecording ? '#B45309' : 'var(--era-accent-text)',
          border: '1px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        {isRecording ? (
          <>
            <Pause className="w-3 h-3" />
            Pause
          </>
        ) : (
          <>
            <Play className="w-3 h-3" />
            Resume
          </>
        )}
      </button>

      {/* Stop & Save (Finalizes this single note) */}
      <button
        type="button"
        onClick={onStopAndSave}
        title="Finish recording and save this note"
        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-opacity hover:opacity-90"
        style={{
          backgroundColor: 'var(--era-danger)',
          color: '#FFFFFF',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        <Square className="w-2.5 h-2.5 fill-current" />
        {compact ? 'Stop' : stopLabel}
      </button>

      {/* Discard current draft */}
      <button
        type="button"
        onClick={onDiscard}
        title="Discard this voice recording"
        aria-label="Discard voice recording"
        className="inline-flex items-center justify-center p-1.5 transition-opacity hover:opacity-80"
        style={{
          color: 'var(--era-text-muted)',
          borderRadius: 'var(--era-radius-button)',
        }}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
