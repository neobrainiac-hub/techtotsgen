import { useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '../../../components/ui';

const CLASSROOM_EMOJIS = [
  '👍',
  '👏',
  '🙌',
  '🎉',
  '🔥',
  '💡',
  '❤️',
  '😂',
  '😮',
  '🤔',
  '😊',
  '🙏',
  '✅',
  '❓',
  '👀',
  '🚀',
  '💯',
  '🤖',
  '📚',
  '⭐',
  '😅',
  '🤯',
  '👋',
  '🫶',
];

interface ChatEmojiPickerProps {
  onSelect: (emoji: string) => void;
  disabled?: boolean;
}

export function ChatEmojiPicker({ onSelect, disabled = false }: ChatEmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Add emoji"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <MaterialIcon name="sentiment_satisfied" size="sm" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pick an emoji"
          className="absolute bottom-full right-0 mb-2 z-40 w-[248px] p-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-lg grid grid-cols-6 gap-1"
        >
          {CLASSROOM_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Insert ${emoji}`}
              onClick={() => {
                onSelect(emoji);
                setOpen(false);
              }}
              className="h-9 w-9 flex items-center justify-center rounded-lg text-lg leading-none hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
