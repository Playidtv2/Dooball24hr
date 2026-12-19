import { useState } from 'react';
import { Shield, Tv } from 'lucide-react';

interface TeamBadgeProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md';
  variant?: 'team' | 'channel';
}

export function TeamBadge({ src, name, size = 'md', variant = 'team' }: TeamBadgeProps) {
  const [failed, setFailed] = useState(false);

  const dimClass = size === 'sm' ? 'w-5 h-5' : 'w-7 h-7';
  const iconClass = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  if (!src || failed) {
    return (
      <span
        className={`${dimClass} shrink-0 rounded-full bg-[#1a1d28] border border-white/10 inline-flex items-center justify-center text-[#8e95a8]`}
        aria-hidden="true"
      >
        {variant === 'channel' ? (
          <Tv className={iconClass} />
        ) : (
          <Shield className={iconClass} />
        )}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${dimClass} shrink-0 rounded-full object-contain bg-[#1a1d28] p-0.5 border border-white/10`}
    />
  );
}
