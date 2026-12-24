import React, { useEffect, useState } from 'react';
import { Film, GripHorizontal, Loader2, Play } from 'lucide-react';
import {
  extractYouTubeVideoId,
  resolveBoardVideoSrc,
  type BoardVideoSourceType,
} from '../services/boardMediaService';

interface BoardVideoCardProps {
  id: string;
  src: string;
  videoSourceType?: BoardVideoSourceType;
  posterUrl?: string;
  youtubeId?: string;
  title?: string;
  width: number;
  height: number;
  isSelected: boolean;
  darkTheme?: boolean;
  onTitleChange?: (nextTitle: string, commit: boolean) => void;
}

export const BoardVideoCard: React.FC<BoardVideoCardProps> = ({
  id,
  src,
  videoSourceType,
  posterUrl,
  youtubeId,
  title = 'Video Clip',
  width,
  height,
  isSelected,
  darkTheme = false,
  onTitleChange,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(
    src.startsWith('idb://') ? null : src
  );
  const [loadingLocal, setLoadingLocal] = useState(src.startsWith('idb://'));
  const [missingLocal, setMissingLocal] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);

  const detectedYtId =
    youtubeId || (videoSourceType === 'youtube' ? extractYouTubeVideoId(src) : null);
  const effectivePoster =
    posterUrl ||
    (detectedYtId ? `https://i.ytimg.com/vi/${detectedYtId}/hqdefault.jpg` : undefined);

  useEffect(() => {
    let active = true;
    if (!src.startsWith('idb://')) {
      setResolvedSrc(src);
      setLoadingLocal(false);
      setMissingLocal(false);
      return;
    }

    setLoadingLocal(true);
    void resolveBoardVideoSrc(src).then((url) => {
      if (!active) return;
      if (url) {
        setResolvedSrc(url);
        setMissingLocal(false);
      } else {
        setMissingLocal(true);
      }
      setLoadingLocal(false);
    });

    return () => {
      active = false;
    };
  }, [src]);

  const cardBg = darkTheme ? '#111827' : '#FFFDF8';
  const cardText = darkTheme ? '#F5F0E8' : '#1A1A1A';
  const cardBorder = isSelected
    ? '2px solid #38BDF8'
    : darkTheme
      ? '1.5px solid rgba(148, 163, 184, 0.45)'
      : '1.5px solid rgba(120, 98, 76, 0.35)';

  return (
    <div
      className="relative flex flex-col select-none"
      style={{
        width: `${Math.max(120, Math.round(width))}px`,
        backgroundColor: cardBg,
        color: cardText,
        border: cardBorder,
        borderRadius: '10px',
        boxShadow: isSelected
          ? '0 18px 36px rgba(15, 23, 42, 0.34)'
          : '0 10px 24px rgba(15, 23, 42, 0.22)',
      }}
    >
      {/* Top Drag Strip (allows smooth dragging without interfering with video controls) */}
      <div
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-grab active:cursor-grabbing"
        style={{
          borderBottom: darkTheme
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1px solid rgba(15, 23, 42, 0.1)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Film className="w-3.5 h-3.5 shrink-0" style={{ color: '#38BDF8' }} />
          {editingTitle && onTitleChange ? (
            <input
              type="text"
              autoFocus
              maxLength={80}
              value={title}
              data-no-drag="true"
              onChange={(e) => onTitleChange(e.target.value, false)}
              onBlur={() => {
                onTitleChange(title, true);
                setEditingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTitleChange(title, true);
                  setEditingTitle(false);
                }
              }}
              className="w-full px-1.5 py-0.5 text-xs font-bold rounded outline-none"
              style={{
                backgroundColor: darkTheme ? '#1E293B' : '#F1F5F9',
                color: cardText,
              }}
            />
          ) : (
            <span
              data-export-text="true"
              onDoubleClick={(e) => {
                if (!onTitleChange) return;
                e.stopPropagation();
                setEditingTitle(true);
              }}
              title={onTitleChange ? 'Double-click to rename video' : title}
              className="text-xs font-bold truncate"
              style={{ color: cardText, lineHeight: 1.4, paddingBottom: '2px' }}
            >
              {title || 'Video Clip'}
            </span>
          )}
        </div>
        <GripHorizontal
          data-export-hide="true"
          data-pdf-hide="true"
          className="w-3.5 h-3.5 shrink-0 opacity-60"
        />
      </div>

      {/* Video Player Slot (swapped to crisp Thumbnail + Play Icon during PNG/PDF export!) */}
      <div
        data-board-video-slot="true"
        data-video-id={id}
        data-video-poster={effectivePoster || ''}
        data-video-title={title || 'Video'}
        data-no-drag="true"
        className="relative w-full bg-black overflow-hidden rounded-b-[8px]"
        style={{
          height: `${Math.max(90, Math.round(height))}px`,
        }}
      >
        {detectedYtId ? (
          <iframe
            src={`https://www.youtube.com/embed/${detectedYtId}?rel=0`}
            title={title || 'YouTube Video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : loadingLocal ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-300 text-xs">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading video...</span>
          </div>
        ) : missingLocal || !resolvedSrc ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center text-slate-200">
            {effectivePoster ? (
              <img
                src={effectivePoster}
                alt={title}
                className="absolute inset-0 w-full h-full object-cover opacity-45"
              />
            ) : null}
            <div className="relative z-10 flex flex-col items-center gap-1">
              <span className="w-10 h-10 rounded-full bg-black/70 border border-white/60 flex items-center justify-center">
                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
              </span>
              <span className="text-[11px] font-semibold">
                Local video unavailable on this device
              </span>
            </div>
          </div>
        ) : (
          <video
            src={resolvedSrc}
            poster={effectivePoster}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black"
          />
        )}
      </div>
    </div>
  );
};
