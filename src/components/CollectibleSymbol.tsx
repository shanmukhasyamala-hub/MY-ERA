import React from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Cake,
  Camera,
  Coffee,
  Compass,
  Crown,
  Disc3,
  Flag,
  Flame,
  Flower2,
  Gamepad2,
  Globe,
  Mountain,
  Music,
  Radio,
  Shield,
  Sparkles,
  Star,
  Telescope,
  Trees,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';

interface CollectibleSymbolProps {
  symbolKey: string;
  color: string;
  size?: number;
}

/**
 * Crisp thematic artwork for MY ERA's 40 unlockable universe collectibles.
 * Uses bespoke inline SVG for signature props (planet, lantern, croissant, cheese, tape, coin)
 * and crisp Lucide icons for remaining artifacts.
 */
export const CollectibleSymbol: React.FC<CollectibleSymbolProps> = ({
  symbolKey,
  color,
  size = 24,
}) => {
  if (symbolKey === 'planet') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="8" fill={color} opacity="0.9" />
        <ellipse
          cx="16"
          cy="16"
          rx="14"
          ry="4.5"
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          transform="rotate(-22 16 16)"
        />
      </svg>
    );
  }
  if (symbolKey === 'lantern') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <line x1="16" y1="3" x2="16" y2="7" stroke={color} strokeWidth="2" />
        <rect x="9" y="7" width="14" height="17" rx="4" fill={color} opacity="0.22" stroke={color} strokeWidth="2" />
        <circle cx="16" cy="15.5" r="3.2" fill={color} />
        <line x1="12" y1="27" x2="20" y2="27" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (symbolKey === 'croissant') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path
          d="M6 21 C7 12, 13 9, 16 9 C19 9, 25 12, 26 21 C23 23, 19 20, 16 20 C13 20, 9 23, 6 21 Z"
          fill={color}
          opacity="0.88"
        />
        <path d="M12 11 L13 19 M20 11 L19 19" stroke="#fff7ec" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (symbolKey === 'cheese') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <polygon points="5,23 16,8 27,23" fill={color} stroke="#92400e" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="15" cy="18" r="2.2" fill="#92400e" opacity="0.55" />
        <circle cx="20" cy="20" r="1.6" fill="#92400e" opacity="0.55" />
        <circle cx="12" cy="20.5" r="1.4" fill="#92400e" opacity="0.55" />
      </svg>
    );
  }
  if (symbolKey === 'coin') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="10.5" fill={color} opacity="0.92" stroke="#92400e" strokeWidth="2" />
        <rect x="14.5" y="10.5" width="3" height="11" rx="1" fill="#ffffff" opacity="0.85" />
      </svg>
    );
  }
  if (symbolKey === 'comet') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path d="M6 26 L18 14" stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
        <path d="M9 26 L21 14" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.28" />
        <circle cx="22" cy="10" r="5" fill={color} />
      </svg>
    );
  }

  const iconStyle = { width: size, height: size, color };
  switch (symbolKey) {
    case 'trophy':
      return <Trophy style={iconStyle} />;
    case 'cartridge':
      return <Gamepad2 style={iconStyle} />;
    case 'crown':
      return <Crown style={iconStyle} />;
    case 'globe':
      return <Globe style={iconStyle} />;
    case 'telescope':
      return <Telescope style={iconStyle} />;
    case 'flower':
      return <Flower2 style={iconStyle} />;
    case 'tape':
    case 'stamp':
      return <Award style={iconStyle} />;
    case 'camera':
      return <Camera style={iconStyle} />;
    case 'bolt':
      return <Zap style={iconStyle} />;
    case 'shield':
      return <Shield style={iconStyle} />;
    case 'book':
      return <BookOpen style={iconStyle} />;
    case 'star':
      return <Star style={iconStyle} />;
    case 'bell':
      return <Bell style={iconStyle} />;
    case 'wind':
      return <Wind style={iconStyle} />;
    case 'cup':
      return <Coffee style={iconStyle} />;
    case 'compass':
      return <Compass style={iconStyle} />;
    case 'tree':
      return <Trees style={iconStyle} />;
    case 'flame':
      return <Flame style={iconStyle} />;
    case 'mountain':
      return <Mountain style={iconStyle} />;
    case 'disc':
      return <Disc3 style={iconStyle} />;
    case 'radio':
      return <Radio style={iconStyle} />;
    case 'music':
      return <Music style={iconStyle} />;
    case 'flag':
      return <Flag style={iconStyle} />;
    case 'cake':
      return <Cake style={iconStyle} />;
    default:
      return <Sparkles style={iconStyle} />;
  }
};
