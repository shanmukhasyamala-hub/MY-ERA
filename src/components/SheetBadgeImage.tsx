import React, { useEffect, useState } from 'react';
import type { UniverseId } from '../types';
import {
  extractDailyBadgeUrl,
  extractThemeBadgeUrl,
  getCachedDailyBadgeUrl,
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
  size = 76,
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

interface DailyBadgeImageProps {
  dayOfYear: number;
  alt: string;
  size?: number;
  locked?: boolean;
  className?: string;
}

export const DailyBadgeImage: React.FC<DailyBadgeImageProps> = ({
  dayOfYear,
  alt,
  size = 48,
  locked = false,
  className = '',
}) => {
  const [src, setSrc] = useState<string>(() => getCachedDailyBadgeUrl(dayOfYear) || '');

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedDailyBadgeUrl(dayOfYear);
    if (cached) {
      setSrc(cached);
      return;
    }
    void extractDailyBadgeUrl(dayOfYear).then((url) => {
      if (!cancelled && url) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [dayOfYear]);

  if (!src) {
    return (
      <div
        className={`rounded-lg animate-pulse ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: 'rgba(148, 163, 184, 0.14)',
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
          ? 'grayscale(0.95) opacity(0.32)'
          : 'drop-shadow(0 3px 6px rgba(15, 23, 42, 0.2))',
      }}
    />
  );
};
