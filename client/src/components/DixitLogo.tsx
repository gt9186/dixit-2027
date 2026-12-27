import React from 'react';

interface DixitLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const DixitLogo: React.FC<DixitLogoProps> = ({ size = 'md', showTagline = false }) => {
  const iconDim = size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';
  const titleSize =
    size === 'sm'
      ? 'text-xl'
      : size === 'lg'
      ? 'text-4xl lg:text-5xl'
      : 'text-2xl lg:text-3xl';
  const badgeSize = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Custom storybook moon + fanned cards + sparkle emblem */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0 drop-shadow-[0_4px_10px_rgba(245,143,41,0.3)]`}
      >
        <defs>
          <linearGradient id="dixitBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFB83F" />
            <stop offset="55%" stopColor="#FF7A5C" />
            <stop offset="100%" stopColor="#E84D8A" />
          </linearGradient>
          <linearGradient id="dixitCard1" x1="16" y1="16" x2="42" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDF7" />
            <stop offset="100%" stopColor="#FFE9C2" />
          </linearGradient>
        </defs>
        {/* Rounded badge */}
        <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#dixitBg)" />
        <rect x="5.5" y="5.5" width="53" height="53" rx="15.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
        {/* Back tilted card */}
        <rect
          x="16"
          y="16"
          width="22"
          height="31"
          rx="4.5"
          transform="rotate(-14 27 31.5)"
          fill="#6C63FF"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        {/* Front tilted card */}
        <rect
          x="25"
          y="15"
          width="23"
          height="32"
          rx="4.5"
          transform="rotate(9 36.5 31)"
          fill="url(#dixitCard1)"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        {/* Whimsical crescent moon inside front card */}
        <path
          d="M39.5 23.5C36.6 24.4 35.1 27.6 36.1 30.6C37 33.4 39.8 35 42.6 34.4C40.7 36.6 37.5 37.3 34.8 35.8C31.7 34.1 30.6 30.2 32.3 27.1C33.8 24.4 36.8 23.1 39.5 23.5Z"
          fill="#F58F29"
        />
        {/* 4-point joyful star */}
        <path
          d="M21 15L22.5 19.5L27 21L22.5 22.5L21 27L19.5 22.5L15 21L19.5 19.5L21 15Z"
          fill="#FFFDF7"
        />
        <circle cx="48" cy="14" r="2.2" fill="#FFFDF7" />
      </svg>

      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-2">
          <span
            className={`font-[family-name:var(--font-display)] ${titleSize} font-bold tracking-wide gold-text`}
          >
            Dixit
          </span>
          <span
            className={`font-[family-name:var(--font-display)] ${badgeSize} font-bold rounded-full bg-[#2B2142] text-[#FFE082] tracking-wider shadow-sm`}
          >
            2027
          </span>
        </div>
        {showTagline && (
          <span className="text-xs font-semibold text-[#6A5A8C] tracking-wide mt-0.5">
            Family Storytelling Party
          </span>
        )}
      </div>
    </div>
  );
};
