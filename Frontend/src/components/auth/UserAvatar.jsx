import { useState } from 'react';
import { resolveAssetUrl } from '../../services/api';

const SIZE_CLASSES = {
  sm: 'w-7 h-7 rounded-lg text-xs',
  md: 'w-10 h-10 rounded-xl text-sm',
  lg: 'w-11 h-11 rounded-xl text-sm',
  xl: 'w-44 h-44 sm:w-52 sm:h-52 rounded-2xl text-5xl',
};

const getInitials = (name) => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  variant = 'seal',
  showRing = false,
  alt,
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const resolvedSrc = resolveAssetUrl(avatarUrl);
  const shouldRenderImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);
  const ringClass = showRing ? 'ring-1 ring-[#1D2B3A]/10 dark:ring-white/15' : '';

  if (shouldRenderImage) {
    return (
      <span
        className={`relative inline-flex shrink-0 overflow-hidden border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9] dark:bg-[#0F172A] select-none ${sizeClass} ${ringClass} ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={alt || `${name || 'User'} profile photo`}
          onError={() => setFailedSrc(resolvedSrc)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  const fallbackPalette =
    variant === 'trigger'
      ? 'bg-[#B25B3E]/12 dark:bg-[#E07A5F]/15 text-[#B25B3E] dark:text-[#E07A5F] font-serif font-semibold'
      : 'bg-[#1D2B3A] dark:bg-[#F8FAFC] text-[#FCFAF6] dark:text-[#0F172A] border border-[#1D2B3A]/15 dark:border-white/20 font-serif font-bold shadow-2xs';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${sizeClass} ${fallbackPalette} ${ringClass} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
