import React from 'react';

interface CompanionAvatarProps {
  companionId: string;
  size?: number;
  className?: string;
}

export const CompanionAvatar: React.FC<CompanionAvatarProps> = ({
  companionId,
  size = 44,
  className = '',
}) => {
  const renderSvg = () => {
    switch (companionId) {
      case 'byte':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <rect x="6" y="10" width="36" height="28" rx="4" fill="#211c48" stroke="#facc15" strokeWidth="3" />
            <rect x="21" y="3" width="6" height="7" fill="#ff4d94" />
            <rect x="19" y="1" width="10" height="4" fill="#facc15" />
            <rect x="13" y="19" width="7" height="7" fill="#4ade80" />
            <rect x="28" y="19" width="7" height="7" fill="#4ade80" />
            <rect x="16" y="30" width="16" height="4" fill="#38bdf8" />
          </svg>
        );
      case 'nova':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <circle cx="24" cy="24" r="18" fill="#0e1733" stroke="#38bdf8" strokeWidth="2.5" />
            <ellipse cx="24" cy="24" rx="22" ry="7" transform="rotate(-18 24 24)" fill="none" stroke="#a78bfa" strokeWidth="2" />
            <circle cx="24" cy="22" r="8" fill="#38bdf8" opacity="0.22" />
            <circle cx="20" cy="22" r="2.6" fill="#e0f2fe" />
            <circle cx="28" cy="22" r="2.6" fill="#e0f2fe" />
            <path d="M19 28 Q24 31 29 28" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
      case 'mochi':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <path d="M9 28 C9 15 15 11 24 11 C33 11 39 15 39 28 C39 36 33 39 24 39 C15 39 9 36 9 28 Z" fill="#fff7f9" stroke="#c85a7c" strokeWidth="2.5" />
            <rect x="16" y="7" width="16" height="6" rx="2" transform="rotate(-6 24 10)" fill="#b8dfd0" opacity="0.9" />
            <circle cx="18.5" cy="24" r="2.3" fill="#352925" />
            <circle cx="29.5" cy="24" r="2.3" fill="#352925" />
            <circle cx="14.5" cy="27.5" r="2.4" fill="#f3b6c6" />
            <circle cx="33.5" cy="27.5" r="2.4" fill="#f3b6c6" />
            <path d="M21 27.5 Q24 30 27 27.5" fill="none" stroke="#352925" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'web-slinger':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <circle cx="24" cy="24" r="18" fill="#c81e3a" stroke="#0f172a" strokeWidth="2.8" />
            <path d="M12 20 L21 25 L14 28 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
            <path d="M36 20 L27 25 L34 28 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
            <path d="M24 6 V42 M6 24 H42" stroke="#0f172a" strokeWidth="1.2" opacity="0.35" />
          </svg>
        );
      case 'tactical-strategist':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <path d="M24 6 L40 12 V24 C40 34 33 40 24 43 C15 40 8 34 8 24 V12 Z" fill="#1d4ed8" stroke="#0f172a" strokeWidth="2.6" />
            <rect x="14" y="19" width="20" height="7" rx="3.5" fill="#f5b700" stroke="#0f172a" strokeWidth="2" />
            <line x1="20" y1="33" x2="28" y2="33" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        );
      case 'cosmic-guardian':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <circle cx="24" cy="24" r="18" fill="#f5b700" stroke="#0f172a" strokeWidth="2.8" />
            <polygon points="24,10 28,20 39,20 30,26 33,37 24,30 15,37 18,26 9,20 20,20" fill="#c81e3a" stroke="#0f172a" strokeWidth="2" />
            <circle cx="24" cy="24" r="4" fill="#ffffff" />
          </svg>
        );
      case 'lumo':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <circle cx="24" cy="25" r="15" fill="#fefce8" stroke="#2f7d57" strokeWidth="2.4" />
            <path d="M24 10 C20 4 13 5 12 11 C17 11 21 12 24 10 Z" fill="#4ade80" stroke="#2f7d57" strokeWidth="1.6" />
            <path d="M24 10 C28 4 35 5 36 11 C31 11 27 12 24 10 Z" fill="#86efac" stroke="#2f7d57" strokeWidth="1.6" />
            <circle cx="19" cy="24" r="2.2" fill="#1f3328" />
            <circle cx="29" cy="24" r="2.2" fill="#1f3328" />
            <circle cx="24" cy="31" r="3" fill="#facc15" opacity="0.65" />
          </svg>
        );
      case 'barnaby':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <ellipse cx="12" cy="23" rx="6" ry="11" fill="#7c4a24" />
            <ellipse cx="36" cy="23" rx="6" ry="11" fill="#7c4a24" />
            <circle cx="24" cy="24" r="14" fill="#f5efe6" stroke="#7c4a24" strokeWidth="2.2" />
            <path d="M12 18 Q18 11 24 16 Q30 11 36 18 L34 24 Q24 20 14 24 Z" fill="#9a5b2c" />
            <circle cx="19" cy="24" r="2.1" fill="#161b24" />
            <circle cx="29" cy="24" r="2.1" fill="#161b24" />
            <ellipse cx="24" cy="28.5" rx="3.5" ry="2.4" fill="#161b24" />
            <rect x="19" y="35" width="10" height="6" rx="2.5" fill="#e39642" stroke="#161b24" strokeWidth="1.5" />
          </svg>
        );
      case 'boom':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <path d="M14 14 V10 H34 V14" fill="none" stroke="#eab308" strokeWidth="3" strokeLinecap="round" />
            <rect x="6" y="14" width="36" height="24" rx="5" fill="#332822" stroke="#e86f33" strokeWidth="2.5" />
            <circle cx="15" cy="27" r="6" fill="#1b1512" stroke="#f7efe3" strokeWidth="1.8" />
            <circle cx="33" cy="27" r="6" fill="#1b1512" stroke="#f7efe3" strokeWidth="1.8" />
            <rect x="21.5" y="21" width="5" height="9" rx="1" fill="#eab308" />
          </svg>
        );
      case 'pip':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <polygon points="10,12 19,17 12,26" fill="#d16b26" stroke="#2c2219" strokeWidth="2" />
            <polygon points="38,12 29,17 36,26" fill="#d16b26" stroke="#2c2219" strokeWidth="2" />
            <ellipse cx="24" cy="26" rx="14" ry="12" fill="#e07a32" stroke="#2c2219" strokeWidth="2" />
            <path d="M12 29 Q24 39 36 29 Q24 32 12 29 Z" fill="#fffdf6" />
            <circle cx="19" cy="24" r="2.2" fill="#2c2219" />
            <circle cx="29" cy="24" r="2.2" fill="#2c2219" />
            <polygon points="21.5,29 26.5,29 24,32" fill="#2c2219" />
            <path d="M15 36 L24 41 L33 36 Z" fill="#2f6f44" />
          </svg>
        );
      case 'brioche':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <path d="M8 29 C8 18 15 13 24 13 C33 13 40 18 40 29 C40 34 36 37 31 35 C27 33 21 33 17 35 C12 37 8 34 8 29 Z" fill="#eab36a" stroke="#7d4a21" strokeWidth="2.2" />
            <path d="M17 15 C19 20 19 26 17 33 M31 15 C29 20 29 26 31 33" fill="none" stroke="#c88437" strokeWidth="2" />
            <circle cx="20.5" cy="24" r="2" fill="#362321" />
            <circle cx="27.5" cy="24" r="2" fill="#362321" />
            <path d="M22 28 Q24 30 26 28" fill="none" stroke="#362321" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'dramatic-cat':
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <polygon points="10,10 19,17 11,24" fill="#64748b" stroke="#1e3a5f" strokeWidth="2" />
            <polygon points="38,10 29,17 37,24" fill="#64748b" stroke="#1e3a5f" strokeWidth="2" />
            <circle cx="24" cy="26" r="13.5" fill="#94a3b8" stroke="#1e3a5f" strokeWidth="2.2" />
            <circle cx="19" cy="24" r="3" fill="#fef08a" stroke="#1e3a5f" strokeWidth="1.4" />
            <circle cx="29" cy="24" r="3" fill="#fef08a" stroke="#1e3a5f" strokeWidth="1.4" />
            <circle cx="19" cy="24" r="1.2" fill="#1e3a5f" />
            <circle cx="29" cy="24" r="1.2" fill="#1e3a5f" />
            <polygon points="22,29 26,29 24,31.5" fill="#f472b6" />
          </svg>
        );
      case 'clever-mouse':
      default:
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
            <circle cx="12" cy="15" r="8" fill="#c7956d" stroke="#1e3a5f" strokeWidth="2" />
            <circle cx="12" cy="15" r="4.5" fill="#f6c7c7" />
            <circle cx="36" cy="15" r="8" fill="#c7956d" stroke="#1e3a5f" strokeWidth="2" />
            <circle cx="36" cy="15" r="4.5" fill="#f6c7c7" />
            <circle cx="24" cy="27" r="13" fill="#d9aa82" stroke="#1e3a5f" strokeWidth="2.2" />
            <circle cx="19.5" cy="25" r="2.2" fill="#1e3a5f" />
            <circle cx="28.5" cy="25" r="2.2" fill="#1e3a5f" />
            <circle cx="24" cy="29.5" r="2.2" fill="#1e3a5f" />
            <path d="M21 33 Q24 35.5 27 33" fill="none" stroke="#1e3a5f" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
    }
  };

  return <span className="inline-flex items-center justify-center shrink-0">{renderSvg()}</span>;
};
