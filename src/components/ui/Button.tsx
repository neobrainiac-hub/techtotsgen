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
    'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container hover:opacity-90 border border-transparent',
  secondary:
    'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high',
  ghost:
    'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent',
  danger:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/30 dark:border-dark-error/30 hover:opacity-90',
  icon:
    'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-label-md',
  md: 'min-h-[40px] px-gutter-md py-gutter-sm text-label-lg',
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
      className={`inline-flex items-center justify-center gap-gutter-sm rounded font-label whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${iconSize} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
