import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button, MaterialIcon } from '../../../components/ui';
import { ChatEmojiPicker } from '../../live/components/ChatEmojiPicker';

const STICKERS = [
  '🚀',
  '🎉',
  '🤖',
  '🦖',
  '🌟',
  '👏',
  '💡',
  '🧪',
  '📚',
  '🎨',
  '🛠️',
  '🌈',
  '🔥',
  '💯',
  '🫶',
  '🏆',
  '😎',
  '🥳',
];

const ICON_BUTTON_CLASS =
  'inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer shrink-0';

interface ChatComposerProps {
  placeholder: string;
  sending: boolean;
  replyingTo?: { senderName: string; preview: string } | null;
  onCancelReply?: () => void;
  editing?: { id: string; body: string } | null;
  onCancelEdit?: () => void;
  onSaveEdit?: (text: string) => void | Promise<void>;
  onSendText: (text: string) => void | Promise<void>;
  onSendSticker: (emoji: string) => void | Promise<void>;
  onSendVoice: (blob: Blob, durationSec: number) => void | Promise<void>;
  onSendMedia?: (file: File) => void | Promise<void>;
}

export function ChatComposer({
  placeholder,
  sending,
  replyingTo = null,
  onCancelReply,
  editing = null,
  onCancelEdit,
  onSaveEdit,
  onSendText,
  onSendSticker,
  onSendVoice,
  onSendMedia,
}: ChatComposerProps) {
  const [text, setText] = useState('');
  const [stickerOpen, setStickerOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const stickerRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const editingId = editing?.id ?? null;
  const previousEditingIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (editingId) {
      setText(editing?.body ?? '');
    } else if (previousEditingIdRef.current) {
      setText('');
    }
    previousEditingIdRef.current = editingId;
  }, [editingId, editing?.body]);

  useEffect(() => {
    if (!stickerOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!stickerRef.current?.contains(event.target as Node)) setStickerOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStickerOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [stickerOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (editing && onSaveEdit) {
      setText('');
      void onSaveEdit(trimmed);
      return;
    }
    setText('');
    void onSendText(trimmed);
  };

  const handleMediaPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void onSendMedia?.(file);
  };

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    setRecordError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      discardRef.current = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const seconds = recordSeconds;
        stopTracks();
        setRecording(false);
        setRecordSeconds(0);
        if (discardRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) void onSendVoice(blob, Math.max(1, seconds));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => setRecordSeconds((prev) => prev + 1), 1000);
    } catch {
      stopTracks();
      setRecordError('Microphone access was denied or unavailable.');
    }
  };

  const finishRecording = (discard: boolean) => {
    discardRef.current = discard;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopTracks();
      setRecording(false);
      setRecordSeconds(0);
    }
  };

  const formatSeconds = (total: number) =>
    `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;

  if (recording) {
    return (
      <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm bg-red-50/70 dark:bg-red-950/20">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
          Recording {formatSeconds(recordSeconds)}
        </span>
        <div className="flex-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Cancel recording"
          onClick={() => finishRecording(true)}
        >
          <MaterialIcon name="delete" size="md" />
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          aria-label="Send voice note"
          onClick={() => finishRecording(false)}
        >
          <MaterialIcon name="send" size="sm" />
          <span>Send</span>
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="p-gutter-sm sm:p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
    >
      {editing ? (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <MaterialIcon
            name="edit"
            size="sm"
            className="text-light-primary dark:text-dark-primary shrink-0"
          />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="font-label text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              Editing message
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              Changes are marked as edited
            </span>
          </div>
          <button
            type="button"
            aria-label="Cancel editing"
            onClick={() => onCancelEdit?.()}
            className="inline-flex items-center justify-center w-7 h-7 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer shrink-0"
          >
            <MaterialIcon name="close" size="sm" />
          </button>
        </div>
      ) : (
        replyingTo && (
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <MaterialIcon
              name="reply"
              size="sm"
              className="text-light-primary dark:text-dark-primary shrink-0"
            />
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                Replying to {replyingTo.senderName}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {replyingTo.preview}
              </span>
            </div>
            <button
              type="button"
              aria-label="Cancel reply"
              onClick={() => onCancelReply?.()}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer shrink-0"
            >
              <MaterialIcon name="close" size="sm" />
            </button>
          </div>
        )
      )}
      <div className="flex items-center gap-1 sm:gap-1.5">
        <ChatEmojiPicker onSelect={(emoji) => setText((prev) => `${prev}${emoji}`)} />

        <div ref={stickerRef} className="relative shrink-0">
          <button
            type="button"
            aria-label="Send a sticker"
            aria-haspopup="dialog"
            aria-expanded={stickerOpen}
            onClick={() => setStickerOpen((prev) => !prev)}
            className={ICON_BUTTON_CLASS}
          >
            <MaterialIcon name="emoji_emotions" size="sm" />
          </button>
          {stickerOpen && (
            <div
              role="dialog"
              aria-label="Pick a sticker"
              className="absolute bottom-full left-0 mb-2 z-40 w-[248px] p-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-lg grid grid-cols-4 gap-1"
            >
              {STICKERS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Send sticker ${emoji}`}
                  onClick={() => {
                    setStickerOpen(false);
                    void onSendSticker(emoji);
                  }}
                  className="h-12 flex items-center justify-center rounded-lg text-2xl leading-none hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {onSendMedia && (
          <>
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/*,video/*,audio/*"
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={handleMediaPick}
            />
            <button
              type="button"
              aria-label="Attach a photo, video or audio file"
              onClick={() => mediaInputRef.current?.click()}
              className={ICON_BUTTON_CLASS}
            >
              <MaterialIcon name="attach_file" size="sm" />
            </button>
          </>
        )}

        <button
          type="button"
          aria-label="Record voice note"
          onClick={() => void startRecording()}
          className={ICON_BUTTON_CLASS}
        >
          <MaterialIcon name="mic" size="sm" />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={editing ? 'Edit your message...' : placeholder}
          aria-label="Message text"
          className="flex-1 min-w-0 min-h-[44px] md:min-h-[40px] px-3 py-2 rounded-lg bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/25 dark:focus-visible:ring-dark-primary/30 focus:border-light-primary dark:focus:border-dark-primary shadow-xs"
        />

        <Button
          type="submit"
          variant="primary"
          disabled={sending || !text.trim()}
          aria-label={editing ? 'Save edited message' : 'Send message'}
          className="shrink-0"
        >
          {editing ? (
            <>
              <MaterialIcon name="check" size="sm" />
              <span className="hidden sm:inline">Save</span>
            </>
          ) : (
            <>
              <MaterialIcon name="send" size="sm" className="sm:hidden" />
              <span className="hidden sm:inline">{sending ? '...' : 'Send'}</span>
            </>
          )}
        </Button>
      </div>
      {recordError && (
        <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
          {recordError}
        </span>
      )}
    </form>
  );
}
