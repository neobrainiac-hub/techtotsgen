import type { HTMLAttributes } from 'react';

interface MaterialIconProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
  filled?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<MaterialIconProps['size']>, string> = {
  sm: 'text-[16px]',
  md: 'text-[20px]',
  lg: 'text-[22px]',
  xl: 'text-[28px]',
};

export function MaterialIcon({
  name,
  filled = false,
  size = 'md',
  className = '',
  ...props
}: MaterialIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${filled ? 'material-symbols-filled' : ''} ${SIZE_CLASSES[size]} select-none ${className}`}
      {...props}
    >
      {name}
    </span>
  );
}
