import { useState } from 'react';
import { resolveAssetUrl } from '../../services/api';

const SIZE_CLASSES = {
  sm: 'w-7 h-7 rounded-lg text-xs',
  md: 'w-10 h-10 rounded-xl text-sm',
  lg: 'w-11 h-11 rounded-xl text-sm',
  xl: 'w-44 h-44 sm:w-52 sm:h-52 rounded-2xl text-5xl',
};

const SIZE_DIMENSIONS = {
  sm: 28,
  md: 40,
  lg: 44,
  xl: 208,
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
  const dimension = SIZE_DIMENSIONS[size] || SIZE_DIMENSIONS.md;
  const resolvedSrc = resolveAssetUrl(avatarUrl);
  const shouldRenderImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);
  const ringClass = showRing ? 'ring-1 ring-[#E2E5F0] dark:ring-[#23293D]' : '';

  if (shouldRenderImage) {
    return (
      <span
        className={`relative inline-flex shrink-0 overflow-hidden border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] select-none ${sizeClass} ${ringClass} ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={alt || `${name || 'User'} profile photo`}
          width={dimension}
          height={dimension}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(resolvedSrc)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  const fallbackPalette =
    variant === 'trigger'
      ? 'bg-[#EEF0F8] dark:bg-[#1B2032] text-[#2D295E] dark:text-[#8DB9F0] border border-[#E2E5F0] dark:border-[#23293D] font-display font-semibold tracking-tight'
      : 'bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] border border-[#2D295E]/15 dark:border-[#8DB9F0]/25 font-display font-bold tracking-tight shadow-2xs';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${sizeClass} ${fallbackPalette} ${ringClass} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
