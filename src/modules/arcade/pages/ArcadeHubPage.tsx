import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  createMultiplayerLobby,
  fetchArcadeHub,
} from '../../../services/arcadeService';
import { formatAuthError } from '../../../services/authService';
import type {
  ArcadeAchievement,
  ArcadeGame,
  ArcadeLobby,
  LeaderboardEntry,
} from '../../../types/domain';

type ArcadeTab = 'games' | 'leaderboards' | 'achievements' | 'lobbies';
type GameFilter = 'all' | 'logic' | 'stem' | 'multiplayer';

const FILTER_OPTIONS: Array<{ id: GameFilter; label: string }> = [
  { id: 'all', label: 'All games' },
  { id: 'logic', label: 'Logic & Circuits' },
  { id: 'stem', label: 'STEM Puzzles' },
  { id: 'multiplayer', label: 'Multiplayer' },
];

export function ArcadeHubPage() {
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ArcadeTab>('games');
  const [gameFilter, setGameFilter] = useState<GameFilter>('all');

  const [games, setGames] = useState<ArcadeGame[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [achievements, setAchievements] = useState<ArcadeAchievement[]>([]);
  const [lobbies, setLobbies] = useState<ArcadeLobby[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [lobbyModalOpen, setLobbyModalOpen] = useState(false);
  const [selectedGameSlug, setSelectedGameSlug] = useState('circuit-path');
  const [lobbyTitle, setLobbyTitle] = useState('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [creatingLobby, setCreatingLobby] = useState(false);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchArcadeHub(user?.id ?? null);
      setGames(res.games);
      setLeaderboard(res.leaderboard);
      setAchievements(res.achievements);
      setLobbies(res.lobbies);
      if (res.games.length > 0 && !res.games.some((g) => g.slug === selectedGameSlug)) {
        setSelectedGameSlug(res.games[0].slug);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedGameSlug, user?.id]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const filteredGames = useMemo(() => {
    if (gameFilter === 'all') return games;
    if (gameFilter === 'multiplayer') return games.filter((g) => g.maxPlayers > 1);
    return games.filter((g) => g.category === gameFilter);
  }, [gameFilter, games]);

  const earnedCount = useMemo(
    () => achievements.filter((a) => Boolean(a.earnedAt)).length,
    [achievements],
  );

  const totalXp = useMemo(
    () =>
      achievements
        .filter((a) => Boolean(a.earnedAt))
        .reduce((sum, a) => sum + a.xpReward, 0),
    [achievements],
  );

  const handleCreateLobby = async (e: FormEvent) => {
    e.preventDefault();
    setLobbyError(null);

    if (isConfigured && !user) {
      navigate('/auth/signin?next=/arcade');
      return;
    }

    if (!isConfigured || !user) {
      const targetLobby = lobbies[0]?.id || 'preview-lobby-ttg-482';
      setLobbyModalOpen(false);
      navigate(`/learning/games/lobby/${targetLobby}`);
      return;
    }

    setCreatingLobby(true);
    try {
      const created = await createMultiplayerLobby({
        gameSlug: selectedGameSlug,
        hostId: user.id,
        hostSummary: {
          id: user.id,
          displayName: profile?.displayName || profile?.username || 'Host',
          username: profile?.username || 'host',
          avatarUrl: profile?.avatarUrl ?? null,
          primaryRole: profile?.primaryRole ?? 'learner',
        },
        title: lobbyTitle,
      });
      setLobbyModalOpen(false);
      setLobbyTitle('');
      navigate(`/learning/games/lobby/${created.id}`);
    } catch (err) {
      setLobbyError(formatAuthError(err));
    } finally {
      setCreatingLobby(false);
    }
  };

  return (
    <AppShell
      title="Games"
      primaryAction={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setLobbyError(null);
            setLobbyModalOpen(true);
          }}
        >
          <MaterialIcon name="sports_esports" size="md" />
          <span className="hidden sm:inline">Host lobby</span>
          <span className="sm:hidden">Host</span>
        </Button>
      }
      rightRail={
        <div className="flex flex-col gap-gutter-md">
          <Card surface="low" className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md">Your Arcade Record</h3>
            <div className="grid grid-cols-2 gap-gutter-sm pt-1">
              <div className="flex flex-col">
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {totalXp}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Achievement XP
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {earnedCount}/{achievements.length}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Badges earned
                </span>
              </div>
            </div>
          </Card>

          <Card surface="low" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title text-title-md">Active Lobbies</h3>
              <Badge variant="numeric">{lobbies.length}</Badge>
            </div>
            {lobbies.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No waiting rooms right now. Host a lobby to invite teammates.
              </p>
            ) : (
              lobbies.slice(0, 3).map((lobby) => (
                <Link
                  key={lobby.id}
                  to={`/learning/games/lobby/${lobby.id}`}
                  className="flex items-center justify-between gap-gutter-xs py-1.5 border-t border-light-outline-variant dark:border-dark-outline-variant hover:underline"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {lobby.gameTitle}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      #{lobby.roomCode} · {lobby.players.length}/{lobby.maxPlayers}
                    </span>
                  </div>
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
              ))
            )}
          </Card>
        </div>
      }
    >
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            STEM &amp; Logic Arcade
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sharpen engineering intuition with circuit logic boards, orbital physics labs, and multiplayer sprints.
          </p>
        </div>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as ArcadeTab)}
          items={[
            { id: 'games', label: 'Games', icon: 'sports_esports', count: games.length },
            {
              id: 'leaderboards',
              label: 'Leaderboards',
              icon: 'leaderboard',
              count: leaderboard.length,
            },
            {
              id: 'achievements',
              label: 'Achievements',
              icon: 'emoji_events',
              count: achievements.length,
            },
            {
              id: 'lobbies',
              label: 'Multiplayer',
              icon: 'groups',
              count: lobbies.length,
            },
          ]}
        />

        {error && <ErrorBanner title="Arcade error" message={error} onRetry={loadHub} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : activeTab === 'games' ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-light-surface-container dark:bg-dark-surface-container max-w-full w-fit overflow-x-auto no-scrollbar sm:flex-wrap">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGameFilter(opt.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md font-label text-label-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    gameFilter === opt.id
                      ? 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {filteredGames.length === 0 ? (
              <EmptyState
                icon="sports_esports"
                title="No games in this category"
                description="Switch filters to explore Logic & Circuits or STEM Physics challenges."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {filteredGames.map((game) => (
                  <Card
                    key={game.id}
                    surface="low"
                    padding="none"
                    className="overflow-hidden flex flex-col"
                  >
                    <div className="aspect-video bg-light-surface-container dark:bg-dark-surface-container">
                      {game.coverUrl ? (
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <MaterialIcon name="sports_esports" size="xl" />
                        </div>
                      )}
                    </div>

                    <div className="p-gutter-md sm:p-gutter-lg flex-1 flex flex-col justify-between gap-gutter-md">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                          {game.category === 'stem' ? 'STEM Puzzle' : 'Logic & Circuits'} ·{' '}
                          {game.difficulty} · Up to {game.maxPlayers} players
                        </span>
                        <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                          {game.title}
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {game.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                        <Link to={`/learning/games/play/${game.slug}`}>
                          <Button variant="primary" size="sm">
                            <MaterialIcon name="play_arrow" size="sm" />
                            <span>Play now</span>
                          </Button>
                        </Link>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSelectedGameSlug(game.slug);
                            setLobbyError(null);
                            setLobbyModalOpen(true);
                          }}
                        >
                          Multiplayer room
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'leaderboards' ? (
          leaderboard.length === 0 ? (
            <EmptyState
              icon="leaderboard"
              title="No scores recorded yet"
              description="Play Circuit Path or Orbital Mechanics Quest to claim the top spot on this week's board."
            />
          ) : (
            <Card surface="low" padding="none" className="overflow-hidden">
              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {leaderboard.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-gutter-sm sm:px-gutter-lg py-gutter-sm sm:py-gutter-md flex flex-wrap sm:flex-nowrap items-center justify-between gap-gutter-sm sm:gap-gutter-md"
                  >
                    <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0 flex-1">
                      <span className="font-mono text-title-md text-light-primary dark:text-dark-primary w-7 tabular-nums shrink-0">
                        #{entry.rank}
                      </span>
                      <Avatar
                        src={entry.player.avatarUrl}
                        name={entry.player.displayName}
                        size="sm"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {entry.player.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {entry.gameTitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0 pl-9 sm:pl-0">
                      <span className="font-mono text-title-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {entry.score.toLocaleString()} pts
                      </span>
                      <span className="font-mono text-mono-sm text-light-success dark:text-dark-success tabular-nums">
                        +{entry.xpEarned} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )
        ) : activeTab === 'achievements' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {achievements.map((ach) => {
              const unlocked = Boolean(ach.earnedAt);
              return (
                <Card key={ach.id} surface="low" className="flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-primary dark:text-dark-primary">
                        <MaterialIcon name={ach.icon} size="md" />
                      </div>
                      <Badge variant={unlocked ? 'success' : 'neutral'}>
                        {unlocked ? 'Unlocked' : `+${ach.xpReward} XP`}
                      </Badge>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface pt-1">
                      {ach.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ach.description}
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {unlocked && ach.earnedAt
                      ? `Earned ${new Date(ach.earnedAt).toLocaleDateString()}`
                      : 'Complete challenge to unlock'}
                  </span>
                </Card>
              );
            })}
          </div>
        ) : lobbies.length === 0 ? (
          <EmptyState
            icon="groups"
            title="No active multiplayer lobbies"
            description="Host a room and invite friends with a room code to start a live match."
            action={
              <Button variant="primary" onClick={() => setLobbyModalOpen(true)}>
                Host multiplayer room
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {lobbies.map((lobby) => (
              <Card key={lobby.id} surface="low" className="flex flex-col justify-between gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      Room #{lobby.roomCode}
                    </span>
                    <Badge variant={lobby.status === 'active' ? 'success' : 'neutral'}>
                      {lobby.status === 'active' ? 'In match' : 'Waiting'}
                    </Badge>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {lobby.title}
                  </h3>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Hosted by {lobby.host.displayName} · {lobby.players.length}/{lobby.maxPlayers} players
                  </span>
                </div>

                <div className="flex justify-end pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <Link to={`/learning/games/lobby/${lobby.id}`}>
                    <Button variant="primary" size="sm">
                      Enter lobby
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Host Multiplayer Lobby Modal */}
      <Modal
        open={lobbyModalOpen}
        onClose={() => setLobbyModalOpen(false)}
        title="Host multiplayer room"
      >
        <form onSubmit={handleCreateLobby} className="flex flex-col gap-gutter-md" noValidate>
          {lobbyError && <ErrorBanner title="Lobby error" message={lobbyError} />}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Select game
            </span>
            <select
              value={selectedGameSlug}
              onChange={(e) => setSelectedGameSlug(e.target.value)}
              className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            >
              {games.map((g) => (
                <option key={g.id} value={g.slug}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>

          <Input
            label="Room name (optional)"
            value={lobbyTitle}
            onChange={(e) => setLobbyTitle(e.target.value)}
            placeholder="e.g., After-School Circuit Sprint"
          />

          <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button type="button" variant="ghost" onClick={() => setLobbyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={creatingLobby}>
              {creatingLobby ? 'Creating room...' : 'Create & enter lobby'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
