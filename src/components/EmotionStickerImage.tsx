import React, { useEffect, useState } from 'react';
import {
  extractEmotionStickerUrl,
  getCachedEmotionStickerUrl,
  getEmotionSheetStickerDef,
} from '../utils/stickerSheetSlicer';

interface EmotionStickerImageProps {
  stickerId: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  draggable?: boolean;
}

export const EmotionStickerImage: React.FC<EmotionStickerImageProps> = ({
  stickerId,
  alt,
  className = '',
  style,
  draggable = false,
}) => {
  const def = getEmotionSheetStickerDef(stickerId);
  const [url, setUrl] = useState<string>(() => getCachedEmotionStickerUrl(stickerId) || '');

  useEffect(() => {
    let active = true;
    const cached = getCachedEmotionStickerUrl(stickerId);
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl('');
    void extractEmotionStickerUrl(stickerId).then((res) => {
      if (active && res) setUrl(res);
    });
    return () => {
      active = false;
    };
  }, [stickerId]);

  if (!def) return null;

  if (!url) {
    return (
      <div
        className={`animate-pulse rounded-lg ${className}`}
        style={{
          backgroundColor: 'rgba(148, 163, 184, 0.16)',
          aspectRatio: `${def.w} / ${def.h}`,
          ...style,
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={url}
      alt={alt || def.label}
      draggable={draggable}
      className={`select-none object-contain ${className}`}
      style={{
        filter: 'drop-shadow(0 3px 6px rgba(15, 23, 42, 0.22))',
        ...style,
      }}
    />
  );
};
