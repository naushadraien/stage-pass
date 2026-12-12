import * as React from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#e7e2d8] bg-white shadow-[0_8px_30px_-12px_rgba(20,20,19,0.09)]',
        className,
      )}
      {...props}
    />
  );
}
