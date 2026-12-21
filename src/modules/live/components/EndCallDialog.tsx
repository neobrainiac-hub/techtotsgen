import { Button, Modal } from '../../../components/ui';

interface EndCallDialogProps {
  open: boolean;
  isHost: boolean;
  onCancel: () => void;
  onLeave: () => void;
  onEndForEveryone: () => void;
}

export function EndCallDialog({
  open,
  isHost,
  onCancel,
  onLeave,
  onEndForEveryone,
}: EndCallDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={isHost ? 'End this call?' : 'Leave this call?'}>
      <div className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {isHost
            ? 'Ending the call closes the classroom for everyone. Leaving keeps the session open for the other participants.'
            : 'You can rejoin from the Live dashboard while the session is still running.'}
        </p>

        <div className="flex flex-col sm:flex-row sm:justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Stay
          </Button>
          <Button type="button" variant="secondary" onClick={onLeave}>
            {isHost ? 'Just leave' : 'Leave call'}
          </Button>
          {isHost && (
            <Button type="button" variant="danger" onClick={onEndForEveryone}>
              End call for everyone
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
