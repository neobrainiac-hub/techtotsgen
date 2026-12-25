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
        className={`w-full min-w-0 min-h-[44px] md:min-h-[40px] ${icon ? 'pl-10 pr-gutter-md' : 'px-3.5'} py-2 rounded-xl bg-white/48 dark:bg-white/6 backdrop-blur-md border ${
          error
            ? 'border-light-error dark:border-dark-error'
            : 'border-white/65 dark:border-white/12 hover:border-white/85 dark:hover:border-white/22'
        } text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/65 dark:placeholder:text-dark-on-surface-variant/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/25 dark:focus-visible:ring-dark-primary/30 focus:border-light-primary dark:focus:border-dark-primary transition-colors duration-state-change shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${className}`}
        {...props}
      />
    </div>
  );

  if (!label && !error && !hint) {
    return inputEl;
  }

  return (
    <label className="flex flex-col gap-1.5 w-full min-w-0">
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
      className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-white/48 dark:bg-white/6 backdrop-blur-md border ${
        error
          ? 'border-light-error dark:border-dark-error'
          : 'border-white/65 dark:border-white/12 hover:border-white/85 dark:hover:border-white/22'
      } text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/65 dark:placeholder:text-dark-on-surface-variant/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/25 dark:focus-visible:ring-dark-primary/30 focus:border-light-primary dark:focus:border-dark-primary transition-colors duration-state-change shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${className}`}
      {...props}
    />
  );

  if (!label && !error) {
    return area;
  }

  return (
    <label className="flex flex-col gap-1.5 w-full min-w-0">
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
