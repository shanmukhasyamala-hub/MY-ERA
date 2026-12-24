import React, { useEffect, useState } from 'react';
import {
  extractMemoryStickerUrl,
  getCachedMemoryStickerUrl,
  getMemorySheetStickerDef,
} from '../utils/stickerSheetSlicer';

interface MemoryStickerImageProps {
  stickerId: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  draggable?: boolean;
}

export const MemoryStickerImage: React.FC<MemoryStickerImageProps> = ({
  stickerId,
  alt,
  className = '',
  style,
  draggable = false,
}) => {
  const def = getMemorySheetStickerDef(stickerId);
  const [url, setUrl] = useState<string>(() => getCachedMemoryStickerUrl(stickerId) || '');

  useEffect(() => {
    let active = true;
    const cached = getCachedMemoryStickerUrl(stickerId);
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl('');
    void extractMemoryStickerUrl(stickerId).then((res) => {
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
