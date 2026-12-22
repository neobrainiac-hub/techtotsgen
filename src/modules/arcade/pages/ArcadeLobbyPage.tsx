import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FocusedShell } from '../../../components/layout/FocusedShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
  SuccessBanner,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  fetchMultiplayerLobby,
  joinMultiplayerLobby,
  leaveMultiplayerLobby,
  subscribeLobbyPlayers,
  toggleLobbyReady,
  updateLobbyStatus,
} from '../../../services/arcadeService';
import { formatAuthError } from '../../../services/authService';
import type { ArcadeLobby } from '../../../types/domain';

export function ArcadeLobbyPage() {
  const { lobbyId } = useParams<{ lobbyId: string }>();
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [lobby, setLobby] = useState<ArcadeLobby | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadLobby = useCallback(async () => {
    if (!lobbyId) return;
    setError(null);
    try {
      const res = await fetchMultiplayerLobby(lobbyId);
      setLobby(res.lobby);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    void loadLobby();
  }, [loadLobby]);

  useEffect(() => {
    if (!lobbyId || !isConfigured) return;
    const unsubscribe = subscribeLobbyPlayers(lobbyId, () => {
      void loadLobby();
    });
    return unsubscribe;
  }, [isConfigured, loadLobby, lobbyId]);

  const currentUserId = user?.id ?? 'preview-current-user';
  const myPlayer = lobby?.players.find((p) => p.userId === currentUserId) ?? null;
  const isHost = Boolean(
    lobby && (lobby.hostId === currentUserId || (!isConfigured && lobby.players.length > 0)),
  );
  const readyCount = lobby?.players.filter((p) => p.isReady).length ?? 0;

  const handleJoinLobby = async () => {
    if (!lobby) return;
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/arcade/lobby/${lobby.id}`);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (!isConfigured) {
        const previewProfile = {
          id: currentUserId,
          displayName: profile?.displayName || profile?.username || 'Jordan Cole',
          username: profile?.username || 'jordan_builds',
          avatarUrl: profile?.avatarUrl ?? null,
          primaryRole: profile?.primaryRole ?? 'learner',
        };
        setLobby((prev) =>
          prev && !prev.players.some((p) => p.userId === currentUserId)
            ? {
                ...prev,
                players: [
                  ...prev.players,
                  {
                    lobbyId: prev.id,
                    userId: currentUserId,
                    isReady: false,
                    joinedAt: new Date().toISOString(),
                    profile: previewProfile,
                  },
                ],
              }
            : prev,
        );
      } else if (user) {
        await joinMultiplayerLobby(lobby.id, user.id);
        await loadLobby();
      }
      setNotice('Joined room roster.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReady = async () => {
    if (!lobby || !myPlayer) return;
    const nextReady = !myPlayer.isReady;

    setLobby((prev) =>
      prev
        ? {
            ...prev,
            players: prev.players.map((p) =>
              p.userId === currentUserId ? { ...p, isReady: nextReady } : p,
            ),
          }
        : prev,
    );

    if (isConfigured && user) {
      try {
        await toggleLobbyReady(lobby.id, user.id, nextReady);
      } catch (err) {
        setError(formatAuthError(err));
        void loadLobby();
      }
    }
  };

  const handleLeaveLobby = async () => {
    if (!lobby) return;
    setBusy(true);
    try {
      if (isConfigured && user) {
        await leaveMultiplayerLobby(lobby.id, user.id);
      }
      navigate('/learning/games');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchMatch = async () => {
    if (!lobby) return;
    setBusy(true);
    setError(null);
    try {
      if (isConfigured && user) {
        await updateLobbyStatus(lobby.id, user.id, 'active');
      }
      setLobby((prev) => (prev ? { ...prev, status: 'active' } : prev));
      navigate(`/learning/games/play/${lobby.gameSlug}`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!lobby || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice(`Lobby invite link copied for Room #${lobby.roomCode}.`);
    } catch {
      setNotice(`Share Room Code #${lobby.roomCode} with teammates.`);
    }
  };

  return (
    <FocusedShell backTo="/learning/games" backLabel="Arcade hub">
      <div className="max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        {error && <ErrorBanner title="Lobby error" message={error} onRetry={loadLobby} />}
        {notice && <SuccessBanner title="Multiplayer room" message={notice} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : !lobby ? (
          <Card surface="low" className="text-center flex flex-col items-center gap-gutter-md py-12">
            <h2 className="font-headline text-headline-md">Multiplayer room not found</h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This room may have closed or finished.
            </p>
            <Link to="/learning/games">
              <Button variant="primary">Return to Arcade</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            <Card surface="low" className="lg:col-span-2 flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      Room #{lobby.roomCode}
                    </span>
                    <Badge variant={lobby.status === 'active' ? 'success' : 'neutral'}>
                      {lobby.status === 'active' ? 'Active match' : 'Waiting for players'}
                    </Badge>
                  </div>
                  <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
                    {lobby.title}
                  </h1>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lobby.gameTitle} · {readyCount} of {lobby.players.length} ready (Max{' '}
                    {lobby.maxPlayers})
                  </span>
                </div>

                <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyInvite()}>
                  <MaterialIcon name="link" size="sm" />
                  <span>Copy link</span>
                </Button>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-md">Player Roster</h2>
                {lobby.players.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No players in this room yet. Join the roster to ready up.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {lobby.players.map((player) => (
                      <div
                        key={player.userId}
                        className="py-gutter-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-gutter-xs sm:gap-gutter-sm"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                          <Avatar
                            src={player.profile.avatarUrl}
                            name={player.profile.displayName}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                              {player.profile.displayName}
                              {player.userId === lobby.hostId ? ' (Host)' : ''}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              @{player.profile.username}
                            </span>
                          </div>
                        </div>

                        <Badge variant={player.isReady ? 'success' : 'neutral'} className="shrink-0">
                          {player.isReady ? 'Ready' : 'Standing by'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                {!myPlayer ? (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy || lobby.players.length >= lobby.maxPlayers}
                    onClick={() => void handleJoinLobby()}
                  >
                    Join room roster
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <Button
                      type="button"
                      variant={myPlayer.isReady ? 'secondary' : 'primary'}
                      onClick={() => void handleToggleReady()}
                    >
                      <MaterialIcon
                        name={myPlayer.isReady ? 'check_circle' : 'radio_button_unchecked'}
                        size="sm"
                      />
                      <span>{myPlayer.isReady ? 'Ready' : 'Ready up'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void handleLeaveLobby()}
                    >
                      Leave room
                    </Button>
                  </div>
                )}

                {isHost && (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy || readyCount === 0}
                    onClick={() => void handleLaunchMatch()}
                  >
                    <MaterialIcon name="play_arrow" size="sm" />
                    <span>Launch match</span>
                  </Button>
                )}
              </div>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md">Match Rules</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                All players mark themselves Ready to synchronize the round start. When the host launches the match, everyone enters {lobby.gameTitle} and posts scores to the shared leaderboard.
              </p>
              {lobby.status === 'active' && (
                <Link to={`/learning/games/play/${lobby.gameSlug}`}>
                  <Button variant="primary" className="w-full">
                    Enter active match
                  </Button>
                </Link>
              )}
            </Card>
          </div>
        )}
      </div>
    </FocusedShell>
  );
}
