import React, { useEffect, useState } from 'react';
import type { UniverseId } from '../types';
import {
  extractThemeBadgeUrl,
  getCachedThemeBadgeUrl,
} from '../utils/badgeSheetSlicer';

interface ThemeBadgeImageProps {
  universeId: UniverseId;
  slotIndex: number;
  alt: string;
  size?: number;
  locked?: boolean;
  className?: string;
}

export const ThemeBadgeImage: React.FC<ThemeBadgeImageProps> = ({
  universeId,
  slotIndex,
  alt,
  size = 84,
  locked = false,
  className = '',
}) => {
  const [src, setSrc] = useState<string>(
    () => getCachedThemeBadgeUrl(universeId, slotIndex) || ''
  );

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedThemeBadgeUrl(universeId, slotIndex);
    if (cached) {
      setSrc(cached);
      return;
    }
    void extractThemeBadgeUrl(universeId, slotIndex).then((url) => {
      if (!cancelled && url) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [universeId, slotIndex]);

  if (!src) {
    return (
      <div
        className={`rounded-full animate-pulse ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: 'rgba(148, 163, 184, 0.16)',
        }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`select-none object-contain ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        filter: locked
          ? 'grayscale(0.92) opacity(0.42) contrast(0.9)'
          : 'drop-shadow(0 5px 10px rgba(15, 23, 42, 0.24))',
      }}
    />
  );
};
