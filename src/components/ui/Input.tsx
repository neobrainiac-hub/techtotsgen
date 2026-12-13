import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: string;
  error?: string;
  hint?: string;
}

export function Input({
  label,
  icon,
  error,
  hint,
  id,
  className = '',
  ...props
}: InputProps) {
  const inputEl = (
    <div className="relative flex items-center w-full min-w-0">
      {icon && (
        <MaterialIcon
          name={icon}
          size="md"
          className="absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
        />
      )}
      <input
        id={id}
        className={`w-full min-w-0 min-h-[44px] md:min-h-[40px] ${icon ? 'pl-10 pr-gutter-md' : 'px-gutter-md'} py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border ${
          error
            ? 'border-light-error dark:border-dark-error'
            : 'border-light-outline-variant dark:border-dark-outline-variant'
        } text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary transition-colors duration-state-change ${className}`}
        {...props}
      />
    </div>
  );

  if (!label && !error && !hint) {
    return inputEl;
  }

  return (
    <label className="flex flex-col gap-gutter-xs w-full min-w-0">
      {label && (
        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
          {label}
        </span>
      )}
      {inputEl}
      {error && (
        <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </span>
      )}
      {hint && !error && (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {hint}
        </span>
      )}
    </label>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({
  label,
  error,
  className = '',
  ...props
}: TextareaProps) {
  const area = (
    <textarea
      className={`w-full min-w-0 px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border ${
        error
          ? 'border-light-error dark:border-dark-error'
          : 'border-light-outline-variant dark:border-dark-outline-variant'
      } text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus:border-light-primary dark:focus:border-dark-primary transition-colors duration-state-change ${className}`}
      {...props}
    />
  );

  if (!label && !error) {
    return area;
  }

  return (
    <label className="flex flex-col gap-gutter-xs w-full min-w-0">
      {label && (
        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
          {label}
        </span>
      )}
      {area}
      {error && (
        <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
          {error}
        </span>
      )}
    </label>
  );
}
