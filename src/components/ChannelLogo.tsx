import React, { useState } from 'react';

interface ChannelLogoProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const PALETTE = [
  'from-cyan-500/30 to-blue-600/30 text-cyan-200 border-cyan-500/30',
  'from-violet-500/30 to-indigo-600/30 text-violet-200 border-violet-500/30',
  'from-emerald-500/30 to-teal-600/30 text-emerald-200 border-emerald-500/30',
  'from-amber-500/30 to-orange-600/30 text-amber-200 border-amber-500/30',
  'from-rose-500/30 to-pink-600/30 text-rose-200 border-rose-500/30',
];

function getInitials(name: string): string {
  const cleaned = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!cleaned) return 'TV';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

function getColorClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export const ChannelLogo: React.FC<ChannelLogoProps> = ({
  src,
  name,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 text-xs rounded-lg'
      : size === 'lg'
        ? 'h-14 w-14 text-base rounded-2xl'
        : 'h-11 w-11 text-xs rounded-xl';

  if (src && !failed) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden bg-slate-900/90 border border-white/10 flex items-center justify-center ${sizeClass} ${className}`}
      >
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 bg-gradient-to-br border flex items-center justify-center font-bold tracking-wider select-none ${getColorClass(
        name
      )} ${sizeClass} ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
};
