import { useEffect, type ReactNode } from 'react';
import { Button } from './Button';
import { MaterialIcon } from './MaterialIcon';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-gutter-lg bg-slate-950/50 backdrop-blur-[2px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidthClass} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md shadow-lg overflow-hidden my-auto`}
      >
        <div className="flex items-center justify-between gap-gutter-sm shrink-0 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface min-w-0 break-words">
            {title}
          </h2>
          <Button
            variant="icon"
            size="sm"
            onClick={onClose}
            aria-label="Close dialog"
            className="shrink-0"
          >
            <MaterialIcon name="close" size="md" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5 flex flex-col gap-gutter-md">
          {children}
        </div>
      </div>
    </div>
  );
}
