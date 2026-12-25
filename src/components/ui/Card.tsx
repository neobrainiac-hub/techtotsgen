import type { HTMLAttributes, ReactNode } from 'react';

type CardSurface = 'lowest' | 'low' | 'base' | 'high';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: CardSurface;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const SURFACE_CLASSES: Record<CardSurface, string> = {
  lowest: 'glass-card',
  low: 'glass-card',
  base: 'glass-card glass-card-base',
  high: 'glass-card glass-card-high',
};

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-gutter-sm',
  md: 'p-gutter-md',
  lg: 'p-gutter-md sm:p-gutter-lg',
};

export function Card({
  surface = 'low',
  interactive = false,
  padding = 'lg',
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-white/65 dark:border-white/11 ${SURFACE_CLASSES[surface]} ${PADDING_CLASSES[padding]} ${
        interactive
          ? 'transition-all duration-150 ease-state-change hover:border-white/90 dark:hover:border-white/22 hover:shadow-[0_22px_48px_-26px_rgba(15,23,42,0.34),inset_0_1px_0_rgba(255,255,255,0.9)] dark:hover:shadow-[0_24px_54px_-28px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.16)]'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
