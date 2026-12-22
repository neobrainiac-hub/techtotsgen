import { MaterialIcon } from '../../../components/ui';
import { formatRecordingTime } from '../../../hooks/useClassroomMedia';

interface ClassroomControlsProps {
  micEnabled: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  screenShareSupported: boolean;
  recording: boolean;
  recordingSeconds: number;
  handRaised: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
  onToggleRecording: () => void;
  onToggleHand: () => void;
  onEndCall: () => void;
}

const INACTIVE_TILE =
  'bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high';
const ACTIVE_TILE =
  'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent';
const DANGER_TILE =
  'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error/40 dark:border-dark-error/40';

interface ControlTileProps {
  label: string;
  ariaLabel: string;
  icon: string;
  active?: boolean;
  tone?: 'default' | 'danger';
  onClick: () => void;
}

function ControlTile({
  label,
  ariaLabel,
  icon,
  active = false,
  tone = 'default',
  onClick,
}: ControlTileProps) {
  const toneClass = active ? (tone === 'danger' ? DANGER_TILE : ACTIVE_TILE) : INACTIVE_TILE;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={ariaLabel}
      className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-lg border px-1.5 py-1.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 ${toneClass}`}
    >
      <MaterialIcon name={icon} size="md" />
      <span className="font-label text-label-sm leading-none whitespace-nowrap">{label}</span>
    </button>
  );
}

export function ClassroomControls({
  micEnabled,
  cameraOn,
  screenSharing,
  screenShareSupported,
  recording,
  recordingSeconds,
  handRaised,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onToggleRecording,
  onToggleHand,
  onEndCall,
}: ClassroomControlsProps) {
  return (
    <div className="p-gutter-sm sm:p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
      <div className="grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-gutter-xs">
        <ControlTile
          label={micEnabled ? 'Mute' : 'Unmute'}
          ariaLabel={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
          icon={micEnabled ? 'mic' : 'mic_off'}
          active={micEnabled}
          onClick={onToggleMic}
        />
        <ControlTile
          label="Video"
          ariaLabel={cameraOn ? 'Stop video' : 'Start video'}
          icon={cameraOn ? 'videocam' : 'videocam_off'}
          active={cameraOn}
          onClick={onToggleCamera}
        />
        <ControlTile
          label="Share"
          ariaLabel={
            screenSharing
              ? 'Stop sharing'
              : screenShareSupported
                ? 'Share screen'
                : 'Present your camera'
          }
          icon="present_to_all"
          active={screenSharing}
          onClick={onToggleScreenShare}
        />
        <ControlTile
          label={recording ? 'Stop' : 'Record'}
          ariaLabel={
            recording ? `Stop recording ${formatRecordingTime(recordingSeconds)}` : 'Record'
          }
          icon="radio_button_checked"
          active={recording}
          tone="danger"
          onClick={onToggleRecording}
        />
        <ControlTile
          label="Hand"
          ariaLabel={handRaised ? 'Lower hand' : 'Raise hand'}
          icon="front_hand"
          active={handRaised}
          onClick={onToggleHand}
        />
      </div>

      <button
        type="button"
        onClick={onEndCall}
        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full sm:w-auto rounded-lg bg-light-error px-4 py-2 font-label text-label-md text-white hover:opacity-90 transition-opacity cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-error/60"
      >
        <MaterialIcon name="call_end" size="sm" />
        <span>End call</span>
      </button>
    </div>
  );
}
