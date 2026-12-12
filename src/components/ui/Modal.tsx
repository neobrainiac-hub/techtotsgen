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
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-dark-surface-container-lowest/80"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidthClass} rounded-xl bg-light-surface dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl`}
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            {title}
          </h2>
          <Button variant="icon" size="sm" onClick={onClose} aria-label="Close dialog">
            <MaterialIcon name="close" size="md" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
