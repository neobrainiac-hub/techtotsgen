import type { HTMLAttributes, ReactNode } from 'react';

type CardSurface = 'lowest' | 'low' | 'base' | 'high';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: CardSurface;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const SURFACE_CLASSES: Record<CardSurface, string> = {
  lowest: 'bg-light-surface dark:bg-dark-surface-container-low shadow-xs',
  low: 'bg-light-surface dark:bg-dark-surface-container-low shadow-xs',
  base: 'bg-light-surface-container-low dark:bg-dark-surface-container',
  high: 'bg-light-surface-container dark:bg-dark-surface-container-high',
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
      className={`rounded-xl border border-light-outline-variant dark:border-dark-outline-variant ${SURFACE_CLASSES[surface]} ${PADDING_CLASSES[padding]} ${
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
