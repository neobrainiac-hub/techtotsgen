import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ArcadeAchievement,
  ArcadeGame,
  ArcadeLobby,
  ArcadeLobbyPlayer,
  AuthorSummary,
  LeaderboardEntry,
} from '../types/domain';
import { PRESET_AVATARS } from './onboardingService';
import { sanitizeMediaUrl } from './socialService';

const PREVIEW_PLAYERS: Record<string, AuthorSummary> = {
  amara: {
    id: 'preview-amara',
    displayName: 'Amara Okafor',
    username: 'amara_robotics',
    avatarUrl: PRESET_AVATARS[0].url,
    primaryRole: 'creator',
  },
  david: {
    id: 'preview-david',
    displayName: 'David Kim',
    username: 'david_py',
    avatarUrl: PRESET_AVATARS[1].url,
    primaryRole: 'mentor',
  },
  jordan: {
    id: 'preview-jordan',
    displayName: 'Jordan Cole',
    username: 'jordan_builds',
    avatarUrl: PRESET_AVATARS[2].url,
    primaryRole: 'learner',
  },
};

export const PREVIEW_GAMES: ArcadeGame[] = [
  {
    id: 'preview-game-circuit-path',
    slug: 'circuit-path',
    title: 'Circuit Path: Binary Grid',
    description:
      'Toggle interconnected binary nodes so the entire circuit matrix lights up in the fewest moves possible.',
    maxPlayers: 4,
    category: 'logic',
    difficulty: 'Levels 1–5',
    coverUrl: '/src/assets/images/arcade_circuit_binary_grid_1797092546492.jpg',
  },
  {
    id: 'preview-game-orbital-mechanics',
    slug: 'orbital-mechanics-quest',
    title: 'Orbital Mechanics Quest',
    description:
      'Dial in launch angle and delta-v thrust to sling your probe around planetary gravity wells and lock onto telemetry beacons.',
    maxPlayers: 2,
    category: 'stem',
    difficulty: 'Physics Lab',
    coverUrl: '/src/assets/images/arcade_orbital_mechanics_quest_1797092546481.jpg',
  },
];

export const PREVIEW_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'preview-lb-1',
    rank: 1,
    gameId: 'preview-game-circuit-path',
    gameTitle: 'Circuit Path: Binary Grid',
    userId: PREVIEW_PLAYERS.amara.id,
    player: PREVIEW_PLAYERS.amara,
    score: 2450,
    xpEarned: 320,
    durationMs: 42000,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'preview-lb-2',
    rank: 2,
    gameId: 'preview-game-circuit-path',
    gameTitle: 'Circuit Path: Binary Grid',
    userId: PREVIEW_PLAYERS.david.id,
    player: PREVIEW_PLAYERS.david,
    score: 2210,
    xpEarned: 280,
    durationMs: 51000,
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'preview-lb-3',
    rank: 3,
    gameId: 'preview-game-orbital-mechanics',
    gameTitle: 'Orbital Mechanics Quest',
    userId: PREVIEW_PLAYERS.jordan.id,
    player: PREVIEW_PLAYERS.jordan,
    score: 1890,
    xpEarned: 240,
    durationMs: 64000,
    createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
  },
];

export const PREVIEW_ACHIEVEMENTS: ArcadeAchievement[] = [
  {
    id: 'preview-ach-1',
    slug: '7-day-logic-streak',
    title: '7-Day Logic Streak',
    description: 'Complete a logic circuit challenge and log your score on the weekly leaderboard.',
    xpReward: 150,
    icon: 'local_fire_department',
    earnedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'preview-ach-2',
    slug: 'zero-waste-circuit',
    title: 'Zero-Waste Circuit',
    description: 'Solve any Circuit Path board at or below the target move par.',
    xpReward: 200,
    icon: 'memory',
    earnedAt: null,
  },
  {
    id: 'preview-ach-3',
    slug: 'stem-pioneer',
    title: 'STEM Pioneer',
    description: 'Complete an Orbital Mechanics Quest telemetry beacon capture.',
    xpReward: 180,
    icon: 'rocket_launch',
    earnedAt: null,
  },
];

export const PREVIEW_LOBBIES: ArcadeLobby[] = [
  {
    id: 'preview-lobby-ttg-482',
    gameId: 'preview-game-circuit-path',
    gameSlug: 'circuit-path',
    gameTitle: 'Circuit Path: Binary Grid',
    maxPlayers: 4,
    hostId: PREVIEW_PLAYERS.amara.id,
    host: PREVIEW_PLAYERS.amara,
    title: 'Speed Circuit Sprint · Room #TTG-482',
    roomCode: 'TTG-482',
    status: 'waiting',
    players: [
      {
        lobbyId: 'preview-lobby-ttg-482',
        userId: PREVIEW_PLAYERS.amara.id,
        isReady: true,
        joinedAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        profile: PREVIEW_PLAYERS.amara,
      },
      {
        lobbyId: 'preview-lobby-ttg-482',
        userId: PREVIEW_PLAYERS.david.id,
        isReady: false,
        joinedAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
        profile: PREVIEW_PLAYERS.david,
      },
    ],
    createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
  },
];

function inferGameCategory(slug: string, rawCategory?: string | null): 'logic' | 'stem' | 'multiplayer' {
  if (rawCategory === 'stem') return 'stem';
  if (rawCategory === 'multiplayer') return 'multiplayer';
  if (slug.includes('orbital')) return 'stem';
  return 'logic';
}

function defaultGameCover(slug: string): string {
  if (slug.includes('orbital')) {
    return '/src/assets/images/arcade_orbital_mechanics_quest_1797092546481.jpg';
  }
  return '/src/assets/images/arcade_circuit_binary_grid_1797092546492.jpg';
}

export async function fetchArcadeHub(viewerId?: string | null): Promise<{
  games: ArcadeGame[];
  leaderboard: LeaderboardEntry[];
  achievements: ArcadeAchievement[];
  lobbies: ArcadeLobby[];
  isLive: boolean;
}> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return {
      games: PREVIEW_GAMES,
      leaderboard: PREVIEW_LEADERBOARD,
      achievements: PREVIEW_ACHIEVEMENTS,
      lobbies: PREVIEW_LOBBIES,
      isLive: false,
    };
  }

  const isColumnOrSchemaErr = (err: unknown): boolean =>
    isSchemaMissingError(err) ||
    (typeof err === 'object' && err !== null && 'code' in err && err.code === '42703');

  const [gamesRes, scoresRes, achRes, userAchRes, lobbiesRes] = await Promise.all([
    client
      .from('games')
      .select('id, slug, title, description, max_players, category, difficulty, cover_url')
      .order('title', { ascending: true }),
    client
      .from('game_scores')
      .select(
        'id, game_id, user_id, score, xp_earned, duration_ms, created_at, game:games(id, title), player:profiles!game_scores_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .order('score', { ascending: false })
      .limit(20),
    client
      .from('achievements')
      .select('id, slug, title, description, xp_reward, icon')
      .order('xp_reward', { ascending: false }),
    viewerId
      ? client
          .from('user_achievements')
          .select('achievement_id, earned_at')
          .eq('user_id', viewerId)
      : Promise.resolve({ data: [], error: null }),
    client
      .from('arcade_lobbies')
      .select(
        'id, game_id, host_id, status, room_code, title, created_at, game:games(id, slug, title, max_players), host:profiles!arcade_lobbies_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .in('status', ['waiting', 'active'])
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  let gameRows = gamesRes.data as Array<Record<string, unknown>> | null;
  if (gamesRes.error) {
    if (!isColumnOrSchemaErr(gamesRes.error)) throw gamesRes.error;
    const baseGamesRes = await client
      .from('games')
      .select('id, slug, title, description, max_players')
      .order('title', { ascending: true });
    if (baseGamesRes.error) throw baseGamesRes.error;
    gameRows = baseGamesRes.data as Array<Record<string, unknown>> | null;
  }

  if (scoresRes.error) throw scoresRes.error;
  if (userAchRes.error) throw userAchRes.error;

  const games: ArcadeGame[] = (gameRows ?? []).map((g) => {
    const slug = String(g.slug ?? 'circuit-path');
    return {
      id: String(g.id),
      slug,
      title: String(g.title ?? 'Arcade Game'),
      description: String(g.description ?? ''),
      maxPlayers: Number(g.max_players ?? 1),
      category: inferGameCategory(slug, typeof g.category === 'string' ? g.category : null),
      difficulty: typeof g.difficulty === 'string' && g.difficulty ? g.difficulty : 'Standard',
      coverUrl:
        sanitizeMediaUrl(typeof g.cover_url === 'string' ? g.cover_url : null) ??
        defaultGameCover(slug),
    };
  });

  const leaderboard: LeaderboardEntry[] = (scoresRes.data ?? []).map((row, idx) => {
    const gameRef = Array.isArray(row.game) ? row.game[0] : row.game;
    const playerRef = Array.isArray(row.player) ? row.player[0] : row.player;
    return {
      id: row.id,
      rank: idx + 1,
      gameId: row.game_id,
      gameTitle: gameRef?.title || 'Arcade Challenge',
      userId: row.user_id,
      player: {
        id: playerRef?.id ?? row.user_id,
        displayName: playerRef?.display_name || playerRef?.username || 'Player',
        username: playerRef?.username || 'player',
        avatarUrl: playerRef?.avatar_url ?? null,
        primaryRole: playerRef?.primary_role ?? 'learner',
      },
      score: row.score,
      xpEarned: row.xp_earned,
      durationMs: row.duration_ms,
      createdAt: row.created_at,
    };
  });

  let achRows = achRes.data as Array<Record<string, unknown>> | null;
  if (achRes.error) {
    if (!isColumnOrSchemaErr(achRes.error)) throw achRes.error;
    const baseAchRes = await client
      .from('achievements')
      .select('id, slug, title, description, xp_reward')
      .order('xp_reward', { ascending: false });
    if (baseAchRes.error) throw baseAchRes.error;
    achRows = baseAchRes.data as Array<Record<string, unknown>> | null;
  }

  const earnedMap = new Map<string, string>();
  for (const ua of userAchRes.data ?? []) {
    earnedMap.set(ua.achievement_id, ua.earned_at);
  }

  const achievements: ArcadeAchievement[] = (achRows ?? []).map((a) => ({
    id: String(a.id),
    slug: String(a.slug),
    title: String(a.title),
    description: String(a.description ?? ''),
    xpReward: Number(a.xp_reward ?? 50),
    icon: typeof a.icon === 'string' && a.icon ? a.icon : 'emoji_events',
    earnedAt: earnedMap.get(String(a.id)) ?? null,
  }));

  let lobbyRows = lobbiesRes.data as Array<Record<string, unknown>> | null;
  if (lobbiesRes.error) {
    if (!isColumnOrSchemaErr(lobbiesRes.error)) throw lobbiesRes.error;
    const baseLobbiesRes = await client
      .from('arcade_lobbies')
      .select(
        'id, game_id, host_id, status, created_at, game:games(id, slug, title, max_players), host:profiles!arcade_lobbies_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .in('status', ['waiting', 'active'])
      .order('created_at', { ascending: false })
      .limit(12);
    if (baseLobbiesRes.error) throw baseLobbiesRes.error;
    lobbyRows = baseLobbiesRes.data as Array<Record<string, unknown>> | null;
  }

  const safeLobbyRows = lobbyRows ?? [];
  const lobbyIds = safeLobbyRows.map((l) => String(l.id));
  const playersByLobby = new Map<string, ArcadeLobbyPlayer[]>();

  if (lobbyIds.length > 0) {
    const { data: lpRows, error: lpErr } = await client
      .from('arcade_lobby_players')
      .select(
        'lobby_id, user_id, is_ready, joined_at, profile:profiles!arcade_lobby_players_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .in('lobby_id', lobbyIds);
    if (lpErr) throw lpErr;

    for (const lp of lpRows ?? []) {
      const prof = Array.isArray(lp.profile) ? lp.profile[0] : lp.profile;
      const list = playersByLobby.get(lp.lobby_id) ?? [];
      list.push({
        lobbyId: lp.lobby_id,
        userId: lp.user_id,
        isReady: lp.is_ready,
        joinedAt: lp.joined_at,
        profile: {
          id: prof?.id ?? lp.user_id,
          displayName: prof?.display_name || prof?.username || 'Player',
          username: prof?.username || 'player',
          avatarUrl: prof?.avatar_url ?? null,
          primaryRole: prof?.primary_role ?? 'learner',
        },
      });
      playersByLobby.set(lp.lobby_id, list);
    }
  }

  const lobbies: ArcadeLobby[] = safeLobbyRows.map((row) => {
    const gameRef = (Array.isArray(row.game) ? row.game[0] : row.game) as
      | Record<string, unknown>
      | undefined;
    const hostRef = (Array.isArray(row.host) ? row.host[0] : row.host) as
      | Record<string, unknown>
      | undefined;
    const rowId = String(row.id);
    const gameTitle = String(gameRef?.title ?? 'Circuit Path: Binary Grid');
    return {
      id: rowId,
      gameId: String(row.game_id),
      gameSlug: String(gameRef?.slug ?? 'circuit-path'),
      gameTitle,
      maxPlayers: Number(gameRef?.max_players ?? 4),
      hostId: String(row.host_id),
      host: {
        id: String(hostRef?.id ?? row.host_id),
        displayName: String(hostRef?.display_name || hostRef?.username || 'Host'),
        username: String(hostRef?.username || 'host'),
        avatarUrl: typeof hostRef?.avatar_url === 'string' ? hostRef.avatar_url : null,
        primaryRole: (hostRef?.primary_role as AuthorSummary['primaryRole']) ?? 'learner',
      },
      title: typeof row.title === 'string' && row.title ? row.title : `${gameTitle} Lobby`,
      roomCode:
        typeof row.room_code === 'string' && row.room_code
          ? row.room_code
          : `TTG-${rowId.slice(0, 4).toUpperCase()}`,
      status: (row.status as ArcadeLobby['status']) ?? 'waiting',
      players: playersByLobby.get(rowId) ?? [],
      createdAt: String(row.created_at),
    };
  });

  return {
    games,
    leaderboard,
    achievements,
    lobbies,
    isLive: true,
  };
}

export async function submitGameScore(params: {
  gameSlug: string;
  userId: string;
  score: number;
  xpEarned: number;
  durationMs: number;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { data: gameRow, error: gameErr } = await supabase
    .from('games')
    .select('id')
    .eq('slug', params.gameSlug)
    .maybeSingle();

  if (gameErr) throw gameErr;
  if (!gameRow) {
    throw new Error(`Arcade game "${params.gameSlug}" was not found.`);
  }

  const { error } = await supabase.from('game_scores').insert({
    game_id: gameRow.id,
    user_id: params.userId,
    score: Math.max(0, Math.round(params.score)),
    xp_earned: Math.max(0, Math.round(params.xpEarned)),
    duration_ms: Math.max(0, Math.round(params.durationMs)),
  });

  if (error) throw error;
}

export async function unlockAchievement(params: {
  achievementSlug: string;
  userId: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { data: achRow, error: achErr } = await supabase
    .from('achievements')
    .select('id')
    .eq('slug', params.achievementSlug)
    .maybeSingle();

  if (achErr) throw achErr;
  if (!achRow) return;

  const { error } = await supabase
    .from('user_achievements')
    .upsert(
      { user_id: params.userId, achievement_id: achRow.id },
      { onConflict: 'user_id,achievement_id', ignoreDuplicates: true },
    );

  if (error) throw error;
}

export async function fetchMultiplayerLobby(
  lobbyId: string,
): Promise<{ lobby: ArcadeLobby | null; isLive: boolean }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const match = PREVIEW_LOBBIES.find((l) => l.id === lobbyId) ?? null;
    return { lobby: match, isLive: false };
  }
  if (lobbyId.startsWith('preview-')) {
    return { lobby: null, isLive: true };
  }

  let lobbyRes = await client
    .from('arcade_lobbies')
    .select(
      'id, game_id, host_id, status, room_code, title, created_at, game:games(id, slug, title, max_players), host:profiles!arcade_lobbies_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('id', lobbyId)
    .maybeSingle();

  if (lobbyRes.error) {
    const isColumnOrSchemaErr =
      isSchemaMissingError(lobbyRes.error) || lobbyRes.error.code === '42703';
    if (!isColumnOrSchemaErr) throw lobbyRes.error;
    const baseLobbyRes = await client
      .from('arcade_lobbies')
      .select(
        'id, game_id, host_id, status, created_at, game:games(id, slug, title, max_players), host:profiles!arcade_lobbies_host_id_fkey(id, display_name, username, avatar_url, primary_role)',
      )
      .eq('id', lobbyId)
      .maybeSingle();
    if (baseLobbyRes.error) throw baseLobbyRes.error;
    lobbyRes = { ...baseLobbyRes, data: baseLobbyRes.data as typeof lobbyRes.data };
  }

  const playersRes = await client
    .from('arcade_lobby_players')
    .select(
      'lobby_id, user_id, is_ready, joined_at, profile:profiles!arcade_lobby_players_user_id_fkey(id, display_name, username, avatar_url, primary_role)',
    )
    .eq('lobby_id', lobbyId)
    .order('joined_at', { ascending: true });

  if (playersRes.error) throw playersRes.error;
  if (!lobbyRes.data) return { lobby: null, isLive: true };

  const row = lobbyRes.data as Record<string, unknown>;
  const gameRef = (Array.isArray(row.game) ? row.game[0] : row.game) as
    | Record<string, unknown>
    | undefined;
  const hostRef = (Array.isArray(row.host) ? row.host[0] : row.host) as
    | Record<string, unknown>
    | undefined;

  const players: ArcadeLobbyPlayer[] = (playersRes.data ?? []).map((lp) => {
    const prof = Array.isArray(lp.profile) ? lp.profile[0] : lp.profile;
    return {
      lobbyId: lp.lobby_id,
      userId: lp.user_id,
      isReady: lp.is_ready,
      joinedAt: lp.joined_at,
      profile: {
        id: prof?.id ?? lp.user_id,
        displayName: prof?.display_name || prof?.username || 'Player',
        username: prof?.username || 'player',
        avatarUrl: prof?.avatar_url ?? null,
        primaryRole: prof?.primary_role ?? 'learner',
      },
    };
  });

  const rowId = String(row.id);
  const gameTitle = String(gameRef?.title ?? 'Circuit Path: Binary Grid');

  return {
    lobby: {
      id: rowId,
      gameId: String(row.game_id),
      gameSlug: String(gameRef?.slug ?? 'circuit-path'),
      gameTitle,
      maxPlayers: Number(gameRef?.max_players ?? 4),
      hostId: String(row.host_id),
      host: {
        id: String(hostRef?.id ?? row.host_id),
        displayName: String(hostRef?.display_name || hostRef?.username || 'Host'),
        username: String(hostRef?.username || 'host'),
        avatarUrl: typeof hostRef?.avatar_url === 'string' ? hostRef.avatar_url : null,
        primaryRole: (hostRef?.primary_role as AuthorSummary['primaryRole']) ?? 'learner',
      },
      title: typeof row.title === 'string' && row.title ? row.title : `${gameTitle} Lobby`,
      roomCode:
        typeof row.room_code === 'string' && row.room_code
          ? row.room_code
          : `TTG-${rowId.slice(0, 4).toUpperCase()}`,
      status: (row.status as ArcadeLobby['status']) ?? 'waiting',
      players,
      createdAt: String(row.created_at),
    },
    isLive: true,
  };
}

export async function createMultiplayerLobby(params: {
  gameSlug: string;
  hostId: string;
  hostSummary: AuthorSummary;
  title?: string;
}): Promise<ArcadeLobby> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }

  const { data: gameRow, error: gameErr } = await supabase
    .from('games')
    .select('id, slug, title, max_players')
    .eq('slug', params.gameSlug)
    .single();

  if (gameErr) throw gameErr;

  const roomCode = `TTG-${Math.floor(100 + Math.random() * 899)}`;
  const lobbyTitle = params.title?.trim() || `${gameRow.title} · Room #${roomCode}`;

  let lobbyRowRes = await supabase
    .from('arcade_lobbies')
    .insert({
      game_id: gameRow.id,
      host_id: params.hostId,
      status: 'waiting',
      room_code: roomCode,
      title: lobbyTitle,
    })
    .select('id, game_id, host_id, status, room_code, title, created_at')
    .single();

  if (lobbyRowRes.error) {
    const baseInsertRes = await supabase
      .from('arcade_lobbies')
      .insert({
        game_id: gameRow.id,
        host_id: params.hostId,
        status: 'waiting',
      })
      .select('id, game_id, host_id, status, created_at')
      .single();
    if (baseInsertRes.error || !baseInsertRes.data) {
      throw baseInsertRes.error ?? lobbyRowRes.error;
    }
    lobbyRowRes = {
      ...baseInsertRes,
      data: {
        ...baseInsertRes.data,
        room_code: roomCode,
        title: lobbyTitle,
      },
    };
  }

  const lobbyRow = lobbyRowRes.data;
  if (!lobbyRow) {
    throw new Error('Unable to create multiplayer lobby.');
  }

  const { error: playerErr } = await supabase.from('arcade_lobby_players').upsert(
    {
      lobby_id: lobbyRow.id,
      user_id: params.hostId,
      is_ready: true,
    },
    { onConflict: 'lobby_id,user_id' },
  );

  if (playerErr) throw playerErr;

  return {
    id: lobbyRow.id,
    gameId: lobbyRow.game_id,
    gameSlug: gameRow.slug,
    gameTitle: gameRow.title,
    maxPlayers: gameRow.max_players,
    hostId: lobbyRow.host_id,
    host: params.hostSummary,
    title: lobbyRow.title || lobbyTitle,
    roomCode: lobbyRow.room_code || roomCode,
    status: lobbyRow.status,
    players: [
      {
        lobbyId: lobbyRow.id,
        userId: params.hostId,
        isReady: true,
        joinedAt: new Date().toISOString(),
        profile: params.hostSummary,
      },
    ],
    createdAt: lobbyRow.created_at,
  };
}

export async function joinMultiplayerLobby(lobbyId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (lobbyId.startsWith('preview-')) {
    throw new Error('Preview lobbies cannot be joined in live mode.');
  }
  const { error } = await supabase.from('arcade_lobby_players').upsert(
    { lobby_id: lobbyId, user_id: userId, is_ready: false },
    { onConflict: 'lobby_id,user_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export async function leaveMultiplayerLobby(lobbyId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (lobbyId.startsWith('preview-')) {
    throw new Error('Preview lobbies cannot be left in live mode.');
  }
  const { error } = await supabase
    .from('arcade_lobby_players')
    .delete()
    .eq('lobby_id', lobbyId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function toggleLobbyReady(
  lobbyId: string,
  userId: string,
  nextReady: boolean,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (lobbyId.startsWith('preview-')) {
    throw new Error('Preview lobbies cannot be updated in live mode.');
  }
  const { error } = await supabase
    .from('arcade_lobby_players')
    .update({ is_ready: nextReady })
    .eq('lobby_id', lobbyId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function updateLobbyStatus(
  lobbyId: string,
  hostId: string,
  status: 'waiting' | 'active' | 'finished',
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (lobbyId.startsWith('preview-')) {
    throw new Error('Preview lobbies cannot be updated in live mode.');
  }
  const { error } = await supabase
    .from('arcade_lobbies')
    .update({ status })
    .eq('id', lobbyId)
    .eq('host_id', hostId);
  if (error) throw error;
}

export function subscribeLobbyPlayers(lobbyId: string, onChange: () => void): () => void {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return () => {};
  const channel = client
    .channel(`arcade-lobby-${lobbyId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'arcade_lobby_players',
        filter: `lobby_id=eq.${lobbyId}`,
      },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'arcade_lobbies',
        filter: `id=eq.${lobbyId}`,
      },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
