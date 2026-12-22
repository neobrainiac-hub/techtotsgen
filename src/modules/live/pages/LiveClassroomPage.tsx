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
import { formatRecordingTime, useClassroomMedia } from '../../../hooks/useClassroomMedia';
import { applyOptimisticLiveHand, executeWithRollback } from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  endLiveSession,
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
import { ChatEmojiPicker } from '../components/ChatEmojiPicker';
import { ClassroomControls } from '../components/ClassroomControls';
import { ClassroomStage } from '../components/ClassroomStage';
import { EndCallDialog } from '../components/EndCallDialog';
import { ReplayPlayer } from '../components/ReplayPlayer';

type ClassroomSidebarTab = 'chat' | 'participants';

export function LiveClassroomPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [session, setSession] = useState<LiveSessionItem | null>(null);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sidebarTab, setSidebarTab] = useState<ClassroomSidebarTab>('chat');
  const [handRaised, setHandRaised] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [ending, setEnding] = useState(false);

  const media = useClassroomMedia({
    onRecordingReady: (url) => {
      setSession((prev) => (prev ? { ...prev, recordingUrl: url } : prev));
    },
  });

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

  const handleEmojiSelect = (emoji: string) => {
    const input = chatInputRef.current;
    if (!input) {
      setChatInput((prev) => prev + emoji);
      return;
    }
    const start = input.selectionStart ?? chatInput.length;
    const end = input.selectionEnd ?? chatInput.length;
    setChatInput(`${chatInput.slice(0, start)}${emoji}${chatInput.slice(end)}`);
    const caret = start + emoji.length;
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(caret, caret);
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

  const viewerId = user?.id ?? 'preview-current-user';
  const isHost = session ? session.hostId === viewerId || !isConfigured : false;

  const leaveRoom = () => {
    media.cleanup();
    navigate('/learning/live');
  };

  const handleEndForEveryone = async () => {
    if (!session) return;
    setEnding(true);
    try {
      if (isConfigured && user) {
        await endLiveSession(session.id, session.recordingUrl);
      }
    } catch (err) {
      setError(formatAuthError(err));
      setEnding(false);
      return;
    }
    setEnding(false);
    setEndDialogOpen(false);
    leaveRoom();
  };

  return (
    <FocusedShell
      backTo="/learning/live"
      backLabel="Back to Live"
      rightSlot={
        session && (
          <div className="flex items-center gap-gutter-xs">
            <Badge variant={session.status === 'live' ? 'error' : 'neutral'}>
              {session.status === 'live' ? 'LIVE' : session.status.toUpperCase()}
            </Badge>
            {media.recording && (
              <Badge variant="error">
                REC {formatRecordingTime(media.recordingSeconds)}
              </Badge>
            )}
          </div>
        )
      }
    >
      <div className="max-w-7xl w-full mx-auto flex flex-col gap-gutter-md">
        {error && <ErrorBanner title="Classroom notice" message={error} onRetry={loadClassroom} />}
        {media.notice && (
          <ErrorBanner
            title={media.notice.title}
            message={media.notice.message}
            onRetry={media.dismissNotice}
          />
        )}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !session ? (
          <EmptyState
            icon="podcasts"
            title="Live classroom not found"
            description="This session may have ended or is unavailable."
            action={
              <Link to="/learning/live">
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
                <ClassroomStage
                  session={session}
                  videoRef={media.videoRef}
                  cameraOn={media.cameraOn}
                  screenSharing={media.screenSharing}
                  shareSource={media.shareSource}
                  micEnabled={media.micEnabled}
                  recording={media.recording}
                  recordingSeconds={media.recordingSeconds}
                />

                <ClassroomControls
                  micEnabled={media.micEnabled}
                  cameraOn={media.cameraOn}
                  screenSharing={media.screenSharing}
                  screenShareSupported={media.screenShareSupported}
                  recording={media.recording}
                  recordingSeconds={media.recordingSeconds}
                  handRaised={handRaised}
                  onToggleMic={() => void media.toggleMic()}
                  onToggleCamera={() => void media.toggleCamera()}
                  onToggleScreenShare={() => void media.toggleScreenShare()}
                  onToggleRecording={media.toggleRecording}
                  onToggleHand={() => void handleToggleHand()}
                  onEndCall={() => setEndDialogOpen(true)}
                />
              </Card>

              {media.recordingUrl && (
                <div className="flex flex-col gap-gutter-sm px-gutter-md py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Recording saved to your downloads. Replay it here with pause, back and
                      forward controls.
                    </span>
                    <a
                      href={media.recordingUrl}
                      download="live-recording.webm"
                      className="inline-flex items-center gap-1 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      <MaterialIcon name="download" size="sm" />
                      Download again
                    </a>
                  </div>
                  <ReplayPlayer src={media.recordingUrl} title="Your session recording" />
                </div>
              )}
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
                            <Link
                              to={`/profile/${msg.sender.username}`}
                              aria-label={`View ${msg.sender.displayName}'s profile`}
                              className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
                            >
                              <Avatar
                                src={msg.sender.avatarUrl}
                                name={msg.sender.displayName}
                                size="sm"
                              />
                            </Link>
                            <div className="flex flex-col min-w-0">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                <Link
                                  to={`/profile/${msg.sender.username}`}
                                  className="hover:underline"
                                >
                                  {msg.sender.displayName}
                                </Link>{' '}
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

                    <form
                      onSubmit={handleSendChat}
                      className="flex items-center gap-1.5 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant"
                    >
                      <input
                        ref={chatInputRef}
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask the room..."
                        aria-label="Classroom chat message"
                        className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant text-base sm:text-body-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                      />
                      <ChatEmojiPicker onSelect={handleEmojiSelect} />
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
                        <Link
                          to={`/profile/${p.profile.username}`}
                          className="flex items-center gap-gutter-xs min-w-0 group"
                        >
                          <Avatar
                            src={p.profile.avatarUrl}
                            name={p.profile.displayName}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate group-hover:underline">
                              {p.profile.displayName}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant capitalize">
                              {p.role}
                            </span>
                          </div>
                        </Link>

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

      <EndCallDialog
        open={endDialogOpen}
        isHost={isHost}
        onCancel={() => setEndDialogOpen(false)}
        onLeave={leaveRoom}
        onEndForEveryone={() => void handleEndForEveryone()}
      />

      {ending && (
        <span className="sr-only" role="status">
          Ending the call…
        </span>
      )}
    </FocusedShell>
  );
}
