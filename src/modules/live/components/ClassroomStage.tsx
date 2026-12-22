import type { RefObject } from 'react';
import { Avatar, Badge, MaterialIcon } from '../../../components/ui';
import { formatRecordingTime } from '../../../hooks/useClassroomMedia';
import type { LiveSessionItem } from '../../../types/domain';

interface ClassroomStageProps {
  session: LiveSessionItem;
  videoRef: RefObject<HTMLVideoElement | null>;
  cameraOn: boolean;
  screenSharing: boolean;
  shareSource: 'screen' | 'camera' | null;
  micEnabled: boolean;
  recording: boolean;
  recordingSeconds: number;
}

export function ClassroomStage({
  session,
  videoRef,
  cameraOn,
  screenSharing,
  shareSource,
  micEnabled,
  recording,
  recordingSeconds,
}: ClassroomStageProps) {
  const mediaActive = cameraOn || screenSharing;
  const presentingCamera = shareSource === 'camera';

  return (
    <>
      <div className="relative aspect-video bg-[#0B0F17]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full ${presentingCamera ? 'object-contain' : 'object-cover'} ${mediaActive ? 'block' : 'hidden'}`}
        />

        {mediaActive && (
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-gutter-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 font-label text-label-sm text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              {screenSharing
                ? presentingCamera
                  ? 'You are presenting your camera'
                  : 'You are sharing your screen'
                : 'Your camera'}
            </span>
          </div>
        )}

        {recording && (
          <div className="absolute top-3 right-3">
            <Badge variant="error">
              <MaterialIcon name="radio_button_checked" size="sm" />
              <span className="tabular-nums">REC {formatRecordingTime(recordingSeconds)}</span>
            </Badge>
          </div>
        )}

        {!mediaActive && (
          <>
            {session.thumbnailUrl ? (
              <img
                src={session.thumbnailUrl}
                alt={session.title}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <MaterialIcon name="podcasts" size="xl" className="text-dark-primary" />
              </div>
            )}

            <div className="hidden sm:flex absolute bottom-4 left-4 right-4 items-center justify-between gap-gutter-sm px-gutter-md py-2.5 rounded-xl bg-[#0B0F17]/90 backdrop-blur-sm border border-white/10 text-white">
              <div className="flex items-center gap-gutter-xs min-w-0">
                <Avatar src={session.host.avatarUrl} name={session.host.displayName} size="sm" />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-md truncate">
                    {session.host.displayName} (Host stage)
                  </span>
                  <span className="font-body text-body-sm text-slate-300 truncate">
                    Presenting workshop slide stage
                  </span>
                </div>
              </div>
              <Badge variant="neutral">{micEnabled ? 'Mic live' : 'Mic muted'}</Badge>
            </div>
          </>
        )}
      </div>

      {!mediaActive && (
        <div className="sm:hidden flex items-center justify-between gap-gutter-sm px-gutter-md py-2 bg-light-surface-container dark:bg-dark-surface-container border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <Avatar src={session.host.avatarUrl} name={session.host.displayName} size="sm" />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                {session.host.displayName}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Host stage
              </span>
            </div>
          </div>
          <Badge variant="neutral">{micEnabled ? 'Mic live' : 'Mic muted'}</Badge>
        </div>
      )}
    </>
  );
}
