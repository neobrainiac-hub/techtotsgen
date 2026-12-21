import { useCallback, useEffect, useRef, useState } from 'react';

export interface MediaNotice {
  title: string;
  message: string;
}

const RECORDING_MIME_TYPES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4',
];

function stopStream(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

function describeMediaError(err: unknown, fallback: string): string {
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'The browser blocked device access. Allow camera and microphone for this site, then try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No matching device was found. Check that a camera or microphone is connected.';
    case 'NotReadableError':
      return 'The device is busy in another app or tab. Close it and try again.';
    default:
      return fallback;
  }
}

export function formatRecordingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

/**
 * Owns the classroom's local media: camera, microphone, screen share and an
 * in-browser recording of whatever is being presented. Camera, mic and screen
 * are separate streams so toggling one never kills another.
 */
export function useClassroomMedia(options: { onRecordingReady?: (url: string) => void } = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const onRecordingReadyRef = useRef(options.onRecordingReady);
  onRecordingReadyRef.current = options.onRecordingReady;

  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<MediaNotice | null>(null);

  const attachPreview = useCallback(() => {
    const element = videoRef.current;
    if (!element) return;
    const stream = screenStreamRef.current ?? cameraStreamRef.current;
    element.srcObject = stream;
    if (stream) {
      void element.play().catch(() => undefined);
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    setCameraOn(false);
    attachPreview();
  }, [attachPreview]);

  const stopScreenShare = useCallback(() => {
    stopStream(screenStreamRef.current);
    screenStreamRef.current = null;
    setScreenSharing(false);
    attachPreview();
  }, [attachPreview]);

  const toggleMic = useCallback(async () => {
    setNotice(null);
    if (micEnabled) {
      const track = micStreamRef.current?.getAudioTracks()[0];
      if (track) track.enabled = false;
      setMicEnabled(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setNotice({
        title: 'Microphone unavailable',
        message: 'This browser does not expose microphone capture. Use HTTPS in a supported browser.',
      });
      return;
    }

    try {
      if (!micStreamRef.current) {
        micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      const track = micStreamRef.current.getAudioTracks()[0];
      if (!track) throw new Error('No audio track was returned by the device.');
      track.enabled = true;
      setMicEnabled(true);
    } catch (err) {
      setNotice({
        title: 'Microphone unavailable',
        message: describeMediaError(err, 'Microphone access failed.'),
      });
    }
  }, [micEnabled]);

  const toggleCamera = useCallback(async () => {
    setNotice(null);
    if (cameraOn) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setNotice({
        title: 'Camera unavailable',
        message: 'This browser does not expose camera capture. Use HTTPS in a supported browser.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      cameraStreamRef.current = stream;
      setCameraOn(true);
      attachPreview();
    } catch (err) {
      setNotice({
        title: 'Camera unavailable',
        message: describeMediaError(err, 'Camera access failed.'),
      });
    }
  }, [attachPreview, cameraOn, stopCamera]);

  const toggleScreenShare = useCallback(async () => {
    setNotice(null);
    if (screenSharing) {
      stopScreenShare();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setNotice({
        title: 'Screen share unavailable',
        message: 'Screen sharing needs a desktop browser — phones and tablets cannot capture their screen here.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
      });
      setScreenSharing(true);
      attachPreview();
    } catch (err) {
      setNotice({
        title: 'Screen share not started',
        message: describeMediaError(err, 'Screen share was cancelled.'),
      });
    }
  }, [attachPreview, screenSharing, stopScreenShare]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, []);

  const startRecording = useCallback(() => {
    setNotice(null);

    if (typeof MediaRecorder === 'undefined') {
      setNotice({
        title: 'Recording unavailable',
        message: 'This browser does not support in-browser recording.',
      });
      return;
    }

    const videoTrack =
      screenStreamRef.current?.getVideoTracks()[0] ??
      cameraStreamRef.current?.getVideoTracks()[0] ??
      null;

    if (!videoTrack) {
      setNotice({
        title: 'Nothing to record yet',
        message: 'Turn on your camera or share your screen first, then start recording.',
      });
      return;
    }

    const tracks: MediaStreamTrack[] = [videoTrack];
    const audioTrack = micStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) tracks.push(audioTrack);

    const mimeType = RECORDING_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        new MediaStream(tracks),
        mimeType ? { mimeType } : undefined,
      );
    } catch (err) {
      setNotice({
        title: 'Recording unavailable',
        message: describeMediaError(err, 'Recording could not start on this device.'),
      });
      return;
    }

    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecording(false);
      setRecordingSeconds(0);
      recorderRef.current = null;

      const blob = new Blob(chunksRef.current, { type: mimeType ?? 'video/webm' });
      chunksRef.current = [];
      if (blob.size === 0) return;

      const extension = (mimeType ?? 'video/webm').startsWith('video/mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);
      setRecordingUrl(url);

      const link = document.createElement('a');
      link.href = url;
      link.download = `live-recording-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      onRecordingReadyRef.current?.(url);
    };

    try {
      recorder.start(1000);
    } catch (err) {
      setNotice({
        title: 'Recording unavailable',
        message: describeMediaError(err, 'Recording could not start on this device.'),
      });
      return;
    }

    recorderRef.current = recorder;
    setRecording(true);
    setRecordingSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  }, []);

  const toggleRecording = useCallback(() => {
    if (recording) {
      stopRecording();
      return;
    }
    startRecording();
  }, [recording, startRecording, stopRecording]);

  const cleanup = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    recorderRef.current = null;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopStream(cameraStreamRef.current);
    stopStream(micStreamRef.current);
    stopStream(screenStreamRef.current);
    cameraStreamRef.current = null;
    micStreamRef.current = null;
    screenStreamRef.current = null;
    setCameraOn(false);
    setMicEnabled(false);
    setScreenSharing(false);
    setRecording(false);
    setRecordingSeconds(0);
    attachPreview();
  }, [attachPreview]);

  useEffect(() => cleanup, [cleanup]);

  return {
    videoRef,
    micEnabled,
    cameraOn,
    screenSharing,
    recording,
    recordingSeconds,
    recordingUrl,
    notice,
    dismissNotice: () => setNotice(null),
    toggleMic,
    toggleCamera,
    toggleScreenShare,
    toggleRecording,
    stopRecording,
    stopCamera,
    stopScreenShare,
    cleanup,
  };
}
