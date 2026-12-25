import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-br from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white hover:brightness-110 border border-white/20 shadow-[0_10px_24px_-12px_rgba(37,99,235,0.7),inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-[0.985]',
  secondary:
    'glass-control text-light-on-surface dark:text-dark-on-surface hover:bg-white/70 dark:hover:bg-white/12 hover:border-white/85 dark:hover:border-white/22 active:scale-[0.985]',
  ghost:
    'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-white/40 dark:hover:bg-white/8 hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent',
  danger:
    'bg-light-error-container/80 dark:bg-dark-error-container/70 backdrop-blur-md text-light-on-error-container dark:text-dark-on-error-container border border-light-error/30 dark:border-dark-error/30 hover:opacity-90',
  icon:
    'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant border border-transparent hover:bg-white/45 dark:hover:bg-white/10 hover:text-light-on-surface dark:hover:text-dark-on-surface',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-label-md',
  md: 'min-h-[40px] px-gutter-md py-2 text-label-lg',
  lg: 'min-h-[44px] px-gutter-lg py-2.5 text-label-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const iconSize =
    variant === 'icon'
      ? size === 'lg'
        ? 'w-11 h-11 p-0'
        : size === 'sm'
          ? 'w-9 h-9 p-0'
          : 'w-10 h-10 p-0'
      : SIZE_CLASSES[size];

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-gutter-sm rounded-lg font-label whitespace-nowrap shrink-0 cursor-pointer transition-all duration-state-change ease-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${iconSize} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
