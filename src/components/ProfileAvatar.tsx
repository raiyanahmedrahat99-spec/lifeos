import { useState } from 'react';

interface ProfileAvatarProps {
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-[13px]',
  md: 'w-11 h-11 text-[15px]',
  lg: 'w-16 h-16 text-[22px]',
};

export function ProfileAvatar({ name, photoUrl, size = 'md' }: ProfileAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const initials = (name || 'O')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const safeUrl = photoUrl && photoUrl.startsWith('https://') && !imgError ? photoUrl : '';

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-2xl shrink-0 overflow-hidden flex items-center justify-center font-display font-bold border border-[var(--border-subtle)] select-none`}
      style={{
        background: 'linear-gradient(135deg, var(--accent-primary-soft), var(--accent-secondary-soft))',
        color: 'var(--accent-primary)',
      }}
    >
      {safeUrl ? (
        <img
          src={safeUrl}
          alt={`${name} profile`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials || 'OT'}</span>
      )}
    </div>
  );
}
