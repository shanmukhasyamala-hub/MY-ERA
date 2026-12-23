import React, { useEffect, useState } from 'react';
import {
  extractSheetStickerUrl,
  getCachedSheetStickerUrl,
  getSheetStickerDef,
} from '../utils/stickerSheetSlicer';

interface SheetStickerImageProps {
  stickerId: string;
  size?: number;
  className?: string;
  withShadow?: boolean;
}

export const SheetStickerImage: React.FC<SheetStickerImageProps> = ({
  stickerId,
  size = 64,
  className = '',
  withShadow = true,
}) => {
  const def = getSheetStickerDef(stickerId);
  const [src, setSrc] = useState<string>(() => getCachedSheetStickerUrl(stickerId) || '');

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedSheetStickerUrl(stickerId);
    if (cached) {
      setSrc(cached);
      return;
    }
    void extractSheetStickerUrl(stickerId).then((url) => {
      if (!cancelled && url) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [stickerId]);

  if (!def) return null;

  // Preserve natural aspect ratio so wide stickers (moon phases, tickets, washi tape) & tall stickers look crisp!
  const aspect = def.w / Math.max(1, def.h);
  const width = aspect >= 1 ? size : Math.round(size * aspect);
  const height = aspect >= 1 ? Math.round(size / aspect) : size;

  if (!src) {
    return (
      <div
        className={`rounded-md animate-pulse ${className}`}
        style={{
          width: `${Math.max(24, width)}px`,
          height: `${Math.max(24, height)}px`,
          backgroundColor: 'rgba(148, 163, 184, 0.18)',
        }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={def.label}
      draggable={false}
      className={`select-none ${className}`}
      style={{
        width: `${Math.max(24, width)}px`,
        height: `${Math.max(24, height)}px`,
        objectFit: 'contain',
        filter: withShadow ? 'drop-shadow(0 4px 8px rgba(15, 23, 42, 0.22))' : 'none',
      }}
    />
  );
};
