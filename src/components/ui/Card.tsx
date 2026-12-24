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
      className={`rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/60 ${SURFACE_CLASSES[surface]} ${PADDING_CLASSES[padding]} ${
        interactive
          ? 'transition-all duration-state-change ease-state-change hover:border-light-outline dark:hover:border-dark-outline hover:shadow-sm'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
