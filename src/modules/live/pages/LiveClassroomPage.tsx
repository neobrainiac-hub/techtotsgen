import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FocusedShell } from '../../../components/layout/FocusedShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { applyOptimisticLiveHand, executeWithRollback } from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  fetchClassroomState,
  sendClassroomChatMessage,
  subscribeClassroomChat,
  toggleRaiseHand,
} from '../../../services/liveService';
import { formatRelativeTime } from '../../../services/socialService';
import type {
  LiveChatMessage,
  LiveParticipant,
  LiveSessionItem,
} from '../../../types/domain';

type ClassroomSidebarTab = 'chat' | 'participants';

export function LiveClassroomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [session, setSession] = useState<LiveSessionItem | null>(null);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const [sidebarTab, setSidebarTab] = useState<ClassroomSidebarTab>('chat');
  const [micMuted, setMicMuted] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [recordingActive, setRecordingActive] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const stopActiveTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopActiveTracks();
    };
  }, [stopActiveTracks]);

  const loadClassroom = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const state = await fetchClassroomState(sessionId, user?.id ?? null);
      setSession(state.session);
      setParticipants(state.participants);
      setMessages(state.messages);
      if (user) {
        const selfPart = state.participants.find((p) => p.userId === user.id);
        if (selfPart) setHandRaised(selfPart.handRaised);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [sessionId, user]);

  useEffect(() => {
    void loadClassroom();
  }, [loadClassroom]);

  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = subscribeClassroomChat(sessionId, (incoming) => {
      setMessages((prev) =>
        prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
      );
    });
    return unsubscribe;
  }, [sessionId]);

  const handleToggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (streamRef.current) {
      for (const track of streamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
  };

  const handleToggleCamera = async () => {
    setMediaNotice(null);
    if (cameraOn) {
      stopActiveTracks();
      setCameraOn(false);
      setScreenSharing(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Camera capture is not available in this browser environment.');
      return;
    }

    try {
      stopActiveTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: !micMuted,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraOn(true);
      setScreenSharing(false);
    } catch {
      setMediaNotice('Camera permission was declined or no camera device was detected.');
    }
  };

  const handleToggleScreenShare = async () => {
    setMediaNotice(null);
    if (screenSharing) {
      stopActiveTracks();
      setScreenSharing(false);
      setCameraOn(false);
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this browser window.');
      return;
    }

    try {
      stopActiveTracks();
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setScreenSharing(false);
      });
      setScreenSharing(true);
      setCameraOn(false);
    } catch {
      setMediaNotice('Screen sharing cancelled.');
    }
  };

  const handleToggleHand = async () => {
    if (!session) return;
    const prevHandRaised = handRaised;
    const prevParticipants = participants;
    const next = !handRaised;
    const selfId = user?.id ?? 'preview-current-user';
    const nextParticipants = applyOptimisticLiveHand(prevParticipants, {
      sessionId: session.id,
      userId: selfId,
      handRaised: next,
      profile: {
        id: selfId,
        displayName: profile?.displayName || profile?.username || 'Jordan Cole',
        username: profile?.username || 'jordan_builds',
        avatarUrl: profile?.avatarUrl ?? null,
        primaryRole: profile?.primaryRole ?? 'learner',
      },
    });

    setError(null);
    await executeWithRollback({
      snapshot: { handRaised: prevHandRaised, participants: prevParticipants },
      optimisticValue: { handRaised: next, participants: nextParticipants },
      applyState: (state) => {
        setHandRaised(state.handRaised);
        setParticipants(state.participants);
      },
      commit: async () => {
        if (isConfigured && user) {
          await toggleRaiseHand(session.id, user.id, next);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/live/${session.id}`);
      return;
    }

    const senderSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    if (!isConfigured || !user) {
      setMessages((prev) => [
        ...prev,
        {
          id: `lc-local-${Date.now()}`,
          sessionId: session.id,
          senderId: senderSummary.id,
          sender: senderSummary,
          body: trimmed,
          createdAt: new Date().toISOString(),
        },
      ]);
      setChatInput('');
      return;
    }

    setSendingChat(true);
    try {
      const sent = await sendClassroomChatMessage({
        sessionId: session.id,
        senderId: user.id,
        senderSummary,
        body: trimmed,
      });
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setChatInput('');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSendingChat(false);
    }
  };

  const handleLeaveRoom = () => {
    stopActiveTracks();
    navigate('/live');
  };

  return (
    <FocusedShell
      backTo="/live"
      backLabel="Back to Live"
      rightSlot={
        session && (
          <div className="hidden sm:flex items-center gap-gutter-xs">
            <Badge variant={session.status === 'live' ? 'error' : 'neutral'}>
              {session.status === 'live' ? 'LIVE' : session.status.toUpperCase()}
            </Badge>
            {recordingActive && <Badge variant="error">REC</Badge>}
          </div>
        )
      }
    >
      <div className="max-w-7xl w-full mx-auto flex flex-col gap-gutter-md">
        {error && <ErrorBanner title="Classroom notice" message={error} onRetry={loadClassroom} />}
        {mediaNotice && <ErrorBanner title="Media device status" message={mediaNotice} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !session ? (
          <EmptyState
            icon="podcasts"
            title="Live classroom not found"
            description="This session may have ended or is unavailable."
            action={
              <Link to="/live">
                <Button variant="primary">Return to Live</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
            {/* Stage & Controls */}
            <div className="lg:col-span-9 flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {session.title}
                  </h1>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Hosted by {session.host.displayName} · {session.roomLabel} ·{' '}
                    {session.isMentorModerated ? 'Mentor-moderated' : 'Open room'}
                  </span>
                </div>
              </div>

              <Card surface="low" padding="none" className="overflow-hidden">
                <div className="relative aspect-video bg-[#0B0F17]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${
                      cameraOn || screenSharing ? 'block' : 'hidden'
                    }`}
                  />

                  {!cameraOn && !screenSharing && (
                    <>
                      {session.thumbnailUrl ? (
                        <img
                          src={session.thumbnailUrl}
                          alt={session.title}
                          className="w-full h-full object-cover opacity-90"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <MaterialIcon
                            name="podcasts"
                            size="xl"
                            className="text-dark-primary"
                          />
                        </div>
                      )}

                      <div className="hidden sm:flex absolute bottom-4 left-4 right-4 items-center justify-between gap-gutter-sm px-gutter-md py-2.5 rounded-xl bg-[#0B0F17]/90 backdrop-blur-sm border border-white/10 text-white">
                        <div className="flex items-center gap-gutter-xs min-w-0">
                          <Avatar
                            src={session.host.avatarUrl}
                            name={session.host.displayName}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md truncate">
                              {session.host.displayName} (Host stage)
                            </span>
                            <span className="font-body text-body-sm text-slate-300 truncate">
                              {screenSharing ? 'Presenting screen' : 'Presenting workshop slide stage'}
                            </span>
                          </div>
                        </div>
                        <Badge variant="neutral">
                          {micMuted ? 'Mic muted' : 'Mic live'}
                        </Badge>
                      </div>
                    </>
                  )}
                </div>

                {!cameraOn && !screenSharing && (
                  <div className="sm:hidden flex items-center justify-between gap-gutter-sm px-gutter-md py-2 bg-light-surface-container dark:bg-dark-surface-container border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="flex items-center gap-gutter-xs min-w-0">
                      <Avatar
                        src={session.host.avatarUrl}
                        name={session.host.displayName}
                        size="sm"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {session.host.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          Host stage
                        </span>
                      </div>
                    </div>
                    <Badge variant="neutral">{micMuted ? 'Mic muted' : 'Mic live'}</Badge>
                  </div>
                )}

                {/* Bottom Controls Toolbar */}
                <div className="p-gutter-sm sm:p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <Button
                      type="button"
                      variant={micMuted ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={handleToggleMic}
                    >
                      <MaterialIcon name={micMuted ? 'mic_off' : 'mic'} size="sm" />
                      <span>{micMuted ? 'Unmute' : 'Mute'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant={cameraOn ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => void handleToggleCamera()}
                    >
                      <MaterialIcon
                        name={cameraOn ? 'videocam' : 'videocam_off'}
                        size="sm"
                      />
                      <span>{cameraOn ? 'Stop video' : 'Start video'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant={screenSharing ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => void handleToggleScreenShare()}
                    >
                      <MaterialIcon name="present_to_all" size="sm" />
                      <span>{screenSharing ? 'Stop sharing' : 'Share screen'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant={recordingActive ? 'danger' : 'secondary'}
                      size="sm"
                      onClick={() => setRecordingActive((prev) => !prev)}
                    >
                      <MaterialIcon name="radio_button_checked" size="sm" />
                      <span>{recordingActive ? 'Stop record' : 'Record'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant={handRaised ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => void handleToggleHand()}
                    >
                      <MaterialIcon name="front_hand" size="sm" />
                      <span>{handRaised ? 'Lower hand' : 'Raise hand'}</span>
                    </Button>
                  </div>

                  <Button type="button" variant="danger" size="sm" onClick={handleLeaveRoom}>
                    <MaterialIcon name="call_end" size="sm" />
                    <span>Leave room</span>
                  </Button>
                </div>
              </Card>
            </div>

            {/* Right Panel: Chat & Participants */}
            <aside className="lg:col-span-3 flex flex-col">
              <Card
                surface="low"
                padding="md"
                className="flex flex-col gap-gutter-md min-h-[340px] lg:min-h-[520px]"
              >
                <Tabs
                  variant="segmented"
                  activeId={sidebarTab}
                  onChange={(id) => setSidebarTab(id as ClassroomSidebarTab)}
                  items={[
                    { id: 'chat', label: 'Chat', count: messages.length },
                    { id: 'participants', label: 'Roster', count: participants.length },
                  ]}
                />

                {sidebarTab === 'chat' ? (
                  <>
                    <div className="flex-1 flex flex-col gap-gutter-sm overflow-y-auto max-h-[380px]">
                      {messages.length === 0 ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Ask questions in classroom chat.
                        </p>
                      ) : (
                        messages.map((msg) => (
                          <div key={msg.id} className="flex items-start gap-gutter-xs">
                            <Avatar
                              src={msg.sender.avatarUrl}
                              name={msg.sender.displayName}
                              size="sm"
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                {msg.sender.displayName}{' '}
                                <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                  · {formatRelativeTime(msg.createdAt)}
                                </span>
                              </span>
                              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                                {msg.body}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleSendChat} className="flex gap-1.5 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask the room..."
                        aria-label="Classroom chat message"
                        className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-base sm:text-body-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={sendingChat || !chatInput.trim()}
                      >
                        Send
                      </Button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col gap-gutter-xs overflow-y-auto max-h-[420px]">
                    {participants.map((p) => (
                      <div
                        key={p.userId}
                        className="flex items-center justify-between gap-gutter-xs py-1.5"
                      >
                        <div className="flex items-center gap-gutter-xs min-w-0">
                          <Avatar
                            src={p.profile.avatarUrl}
                            name={p.profile.displayName}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {p.profile.displayName}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant capitalize">
                              {p.role}
                            </span>
                          </div>
                        </div>

                        {p.handRaised && (
                          <Badge variant="warning">
                            <MaterialIcon name="front_hand" size="sm" />
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </aside>
          </div>
        )}
      </div>
    </FocusedShell>
  );
}
