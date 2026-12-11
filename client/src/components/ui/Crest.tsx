import clsx from 'clsx';
import { useState } from 'react';
import { initials } from '../../lib/format';

const SIZES = { xs: 'size-5 text-[8px]', sm: 'size-6 text-[9px]', md: 'size-8 text-[10px]', lg: 'size-12 text-xs', xl: 'size-20 text-base' };

interface CrestProps {
  src: string | null | undefined;
  name: string;
  size?: keyof typeof SIZES;
  /** Round photo (players) instead of a contained crest. */
  rounded?: boolean;
  className?: string;
}

/** Team crest, competition logo or player photo with an initials fallback. */
export function Crest({ src, name, size = 'sm', rounded, className }: CrestProps) {
  const [failed, setFailed] = useState(false);
  const box = clsx('inline-flex shrink-0 items-center justify-center overflow-hidden', SIZES[size], rounded ? 'rounded-full bg-surface-2' : 'rounded-md', className);
  if (!src || failed) {
    return (
      <span aria-hidden className={clsx(box, 'bg-surface-2 font-bold text-muted')}>
        {size === 'xs' ? initials(name).slice(0, 2) : initials(name)}
      </span>
    );
  }
  return (
    <span className={box}>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={clsx('size-full', rounded ? 'object-cover' : 'object-contain')}
      />
    </span>
  );
}
