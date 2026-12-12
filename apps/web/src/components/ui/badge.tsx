import * as React from 'react';
import { cn } from '@/lib/cn';

type BadgeVariant = 'default' | 'vermilion' | 'vip' | 'frontRow' | 'ga' | 'danger' | 'outline';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[#f3efe7] text-[#3f3c37] border-[#e2dcd0]',
  vermilion: 'bg-[#e84825] text-white border-[#e84825]',
  vip: 'bg-[#fdf6e7] text-[#9a6b16] border-[#ead7a8]',
  frontRow: 'bg-[#fff1eb] text-[#b93815] border-[#f6c8b6]',
  ga: 'bg-[#edf6f3] text-[#1e4e45] border-[#bfe0d6]',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  outline: 'bg-white text-stone-700 border-stone-300',
};

export function Badge({
  className,
  variant = 'default',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
