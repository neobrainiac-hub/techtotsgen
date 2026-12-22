import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FocusedShell } from '../../../components/layout/FocusedShell';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  MaterialIcon,
  SuccessBanner,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PREVIEW_GAMES,
  submitGameScore,
  unlockAchievement,
} from '../../../services/arcadeService';
import { formatAuthError } from '../../../services/authService';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface CircuitLevelConfig {
  level: number;
  size: number;
  par: number;
  seedMoves: Array<[number, number]>;
}

const CIRCUIT_LEVELS: CircuitLevelConfig[] = [
  {
    level: 1,
    size: 3,
    par: 3,
    seedMoves: [
      [1, 1],
      [0, 1],
    ],
  },
  {
    level: 2,
    size: 3,
    par: 4,
    seedMoves: [
      [0, 0],
      [1, 2],
      [2, 0],
    ],
  },
  {
    level: 3,
    size: 3,
    par: 5,
    seedMoves: [
      [0, 1],
      [1, 0],
      [1, 2],
      [2, 1],
    ],
  },
  {
    level: 4,
    size: 4,
    par: 5,
    seedMoves: [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ],
  },
  {
    level: 5,
    size: 4,
    par: 6,
    seedMoves: [
      [0, 0],
      [0, 3],
      [1, 2],
      [2, 1],
      [3, 3],
    ],
  },
];

function toggleCross(grid: boolean[][], r: number, c: number): boolean[][] {
  const size = grid.length;
  const next = grid.map((row) => [...row]);
  const offsets = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of offsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      next[nr][nc] = !next[nr][nc];
    }
  }
  return next;
}

function buildCircuitBoard(levelCfg: CircuitLevelConfig): boolean[][] {
  let grid = Array.from({ length: levelCfg.size }, () =>
    Array.from({ length: levelCfg.size }, () => true),
  );
  for (const [r, c] of levelCfg.seedMoves) {
    grid = toggleCross(grid, r, c);
  }
  return grid;
}

function playBeep(freq: number, durationSec = 0.08): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
  } catch {
    // ignore Web Audio restrictions
  }
}

interface OrbitalStage {
  stage: number;
  title: string;
  planetX: number;
  planetY: number;
  beaconX: number;
  beaconY: number;
  beaconRadius: number;
  gravity: number;
}

const ORBITAL_STAGES: OrbitalStage[] = [
  {
    stage: 1,
    title: 'Stage 1 · Low Relay Capture',
    planetX: 280,
    planetY: 160,
    beaconX: 430,
    beaconY: 120,
    beaconRadius: 22,
    gravity: 2800,
  },
  {
    stage: 2,
    title: 'Stage 2 · Polar Slingshot',
    planetX: 270,
    planetY: 165,
    beaconX: 415,
    beaconY: 245,
    beaconRadius: 20,
    gravity: 3400,
  },
  {
    stage: 3,
    title: 'Stage 3 · Deep Ring Rendezvous',
    planetX: 255,
    planetY: 160,
    beaconX: 445,
    beaconY: 85,
    beaconRadius: 18,
    gravity: 3900,
  },
];

export function ArcadePlayPage() {
  const { gameSlug = 'circuit-path' } = useParams<{ gameSlug: string }>();
  const { user, isConfigured } = useAuth();

  const isOrbital = gameSlug === 'orbital-mechanics-quest';
  const gameMeta = useMemo(
    () =>
      PREVIEW_GAMES.find((g) => g.slug === gameSlug) ?? {
        id: 'custom-game',
        slug: gameSlug,
        title: isOrbital ? 'Orbital Mechanics Quest' : 'Circuit Path: Binary Grid',
        description:
          'Interactive STEM logic puzzle designed for quick strategic mastery.',
        maxPlayers: 4,
        category: isOrbital ? ('stem' as const) : ('logic' as const),
        difficulty: 'Standard',
        coverUrl: null,
      },
    [gameSlug, isOrbital],
  );

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [lastScore, setLastScore] = useState(0);
  const [lastXp, setLastXp] = useState(0);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Circuit Path State
  const [levelIdx, setLevelIdx] = useState(0);
  const levelConfig = CIRCUIT_LEVELS[levelIdx] ?? CIRCUIT_LEVELS[0];
  const [grid, setGrid] = useState<boolean[][]>(() =>
    buildCircuitBoard(CIRCUIT_LEVELS[0]),
  );
  const [moves, setMoves] = useState(0);

  // Orbital Mechanics State
  const [stageIdx, setStageIdx] = useState(0);
  const orbitalStage = ORBITAL_STAGES[stageIdx] ?? ORBITAL_STAGES[0];
  const [launchAngle, setLaunchAngle] = useState(-24);
  const [thrustPct, setThrustPct] = useState(72);
  const [probePos, setProbePos] = useState({ x: 75, y: 160 });
  const [trail, setTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [probeFlying, setProbeFlying] = useState(false);
  const [orbitalFeedback, setOrbitalFeedback] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const interval = window.setInterval(() => {
      setElapsedMs((prev) => prev + 100);
    }, 100);
    return () => window.clearInterval(interval);
  }, [gameState]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const persistRoundResult = useCallback(
    async (score: number, xpEarned: number, durationMs: number, achievementSlug?: string) => {
      setLastScore(score);
      setLastXp(xpEarned);
      setSaveError(null);

      if (!isConfigured || !user) {
        setSaveNotice(
          `Score ${score.toLocaleString()} pts (+${xpEarned} XP) recorded for this session.`,
        );
        return;
      }

      try {
        await submitGameScore({
          gameSlug: gameMeta.slug,
          userId: user.id,
          score,
          xpEarned,
          durationMs,
        });
        await unlockAchievement({ achievementSlug: '7-day-logic-streak', userId: user.id });
        if (achievementSlug) {
          await unlockAchievement({ achievementSlug, userId: user.id });
        }
        setSaveNotice(`Saved ${score.toLocaleString()} pts (+${xpEarned} XP) to Weekly Leaderboard.`);
      } catch (err) {
        setSaveError(formatAuthError(err));
      }
    },
    [gameMeta.slug, isConfigured, user],
  );

  const startCircuitGame = (targetLevelIdx = levelIdx) => {
    const cfg = CIRCUIT_LEVELS[targetLevelIdx] ?? CIRCUIT_LEVELS[0];
    setLevelIdx(targetLevelIdx);
    setGrid(buildCircuitBoard(cfg));
    setMoves(0);
    setElapsedMs(0);
    setSaveNotice(null);
    setSaveError(null);
    setGameState('PLAYING');
  };

  const handleCircuitCellClick = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;
    if (soundEnabled) playBeep(440);
    const nextGrid = toggleCross(grid, r, c);
    const nextMoves = moves + 1;
    setGrid(nextGrid);
    setMoves(nextMoves);

    const solved = nextGrid.every((row) => row.every(Boolean));
    if (solved) {
      if (soundEnabled) playBeep(660, 0.18);
      const parDiff = Math.max(0, levelConfig.par - nextMoves);
      const speedBonus = Math.max(50, 450 - Math.floor(elapsedMs / 250));
      const score = 1000 + levelConfig.level * 200 + parDiff * 150 + speedBonus;
      const xp = 80 + levelConfig.level * 25 + (nextMoves <= levelConfig.par ? 60 : 0);
      setGameState('ROUND_SUMMARY');
      void persistRoundResult(
        score,
        xp,
        elapsedMs,
        nextMoves <= levelConfig.par ? 'zero-waste-circuit' : undefined,
      );
    }
  };

  const startOrbitalGame = (targetStageIdx = stageIdx) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setStageIdx(targetStageIdx);
    setProbePos({ x: 75, y: 160 });
    setTrail([]);
    setProbeFlying(false);
    setOrbitalFeedback(null);
    setElapsedMs(0);
    setSaveNotice(null);
    setSaveError(null);
    setGameState('PLAYING');
  };

  const handleLaunchProbe = () => {
    if (probeFlying || gameState !== 'PLAYING') return;
    if (soundEnabled) playBeep(520, 0.12);

    const rad = (launchAngle * Math.PI) / 180;
    const speed = 2.1 + (thrustPct / 100) * 3.4;
    let x = 75;
    let y = 160;
    let vx = Math.cos(rad) * speed;
    let vy = Math.sin(rad) * speed;
    const nextTrail: Array<{ x: number; y: number }> = [{ x, y }];

    setProbeFlying(true);
    setOrbitalFeedback(null);
    setProbePos({ x, y });
    setTrail(nextTrail);

    let stepCount = 0;

    const tick = () => {
      stepCount += 1;
      const dx = orbitalStage.planetX - x;
      const dy = orbitalStage.planetY - y;
      const distSq = Math.max(900, dx * dx + dy * dy);
      const dist = Math.sqrt(distSq);

      const accel = orbitalStage.gravity / distSq;
      vx += (dx / dist) * accel;
      vy += (dy / dist) * accel;
      x += vx;
      y += vy;

      if (stepCount % 2 === 0) {
        nextTrail.push({ x, y });
        setTrail([...nextTrail]);
      }
      setProbePos({ x, y });

      // Check planet collision (radius 34)
      if (dist < 34) {
        setProbeFlying(false);
        setOrbitalFeedback('Probe entered upper atmosphere. Adjust angle or boost thrust.');
        if (soundEnabled) playBeep(220, 0.16);
        return;
      }

      // Check beacon capture
      const bdx = orbitalStage.beaconX - x;
      const bdy = orbitalStage.beaconY - y;
      const bDist = Math.sqrt(bdx * bdx + bdy * bdy);
      if (bDist <= orbitalStage.beaconRadius + 6) {
        setProbeFlying(false);
        if (soundEnabled) playBeep(740, 0.2);
        const fuelBonus = Math.max(40, (100 - thrustPct) * 6);
        const score = 1200 + orbitalStage.stage * 250 + fuelBonus;
        const xp = 110 + orbitalStage.stage * 35;
        setGameState('ROUND_SUMMARY');
        void persistRoundResult(score, xp, elapsedMs, 'stem-pioneer');
        return;
      }

      // Out of bounds
      if (x < -20 || x > 540 || y < -20 || y > 340 || stepCount > 360) {
        setProbeFlying(false);
        setOrbitalFeedback('Telemetry signal lost beyond range. Recalibrate and relaunch.');
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const poweredNodes = useMemo(
    () => grid.reduce((acc, row) => acc + row.filter(Boolean).length, 0),
    [grid],
  );
  const totalNodes = grid.length * grid.length;

  return (
    <FocusedShell
      backTo="/learning/games"
      backLabel="Arcade hub"
      rightSlot={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSoundEnabled((prev) => !prev)}
        >
          <MaterialIcon name={soundEnabled ? 'volume_up' : 'volume_off'} size="sm" />
          <span>{soundEnabled ? 'Sound on' : 'Muted'}</span>
        </Button>
      }
    >
      <div className="max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Top Unobtrusive HUD */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
              {gameMeta.category === 'stem' ? 'STEM Physics Lab' : 'Logic & Circuits'} ·{' '}
              {isOrbital ? orbitalStage.title : `Level ${levelConfig.level} of ${CIRCUIT_LEVELS.length}`}
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {gameMeta.title}
            </h1>
          </div>

          {gameState === 'PLAYING' && (
            <div className="flex items-center gap-gutter-lg font-mono text-title-sm tabular-nums">
              {!isOrbital && (
                <div className="flex flex-col items-end">
                  <span className="text-light-on-surface dark:text-dark-on-surface">
                    {moves} / {levelConfig.par}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Moves (Par)
                  </span>
                </div>
              )}
              <div className="flex flex-col items-end">
                <span className="text-light-on-surface dark:text-dark-on-surface">
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Time
                </span>
              </div>
            </div>
          )}
        </div>

        {saveError && <ErrorBanner title="Score sync notice" message={saveError} />}
        {saveNotice && <SuccessBanner title="Match recorded" message={saveNotice} />}

        {/* Game State Machine */}
        {gameState === 'TITLE_MENU' ? (
          <Card surface="low" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-center">
            <div className="aspect-video rounded overflow-hidden bg-light-surface-container dark:bg-dark-surface-container">
              <img
                src={
                  isOrbital
                    ? '/src/assets/images/arcade_orbital_mechanics_quest_1797092546481.jpg'
                    : '/src/assets/images/arcade_circuit_binary_grid_1797092546492.jpg'
                }
                alt={gameMeta.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-lg">How to play</h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                {isOrbital
                  ? 'Set your probe launch angle and thruster delta-v, then launch around the planetary gravity well to intercept the telemetry beacon.'
                  : 'Clicking any circuit node toggles that tile and its 4 orthogonal neighbors. Power up every node on the board within the move par for bonus XP.'}
              </p>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-2">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => (isOrbital ? startOrbitalGame(0) : startCircuitGame(0))}
                >
                  <MaterialIcon name="play_arrow" size="md" />
                  <span>Start game</span>
                </Button>
                <Link to="/learning/games">
                  <Button variant="secondary">Back to Arcade</Button>
                </Link>
              </div>
            </div>
          </Card>
        ) : gameState === 'ROUND_SUMMARY' ? (
          <Card surface="base" className="flex flex-col items-center text-center gap-gutter-md py-10">
            <div className="w-14 h-14 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-success dark:text-dark-success">
              <MaterialIcon name="emoji_events" size="xl" />
            </div>
            <h2 className="font-headline text-headline-md">
              {isOrbital ? `${orbitalStage.title} Captured` : `Level ${levelConfig.level} Circuit Online`}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {isOrbital
                ? `Completed in ${(elapsedMs / 1000).toFixed(1)}s at ${thrustPct}% thrust`
                : `Solved in ${moves} moves (Par ${levelConfig.par}) · ${(elapsedMs / 1000).toFixed(1)}s`}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-gutter-lg sm:gap-gutter-xl py-2 font-mono tabular-nums">
              <div className="flex flex-col">
                <span className="text-headline-md text-light-primary dark:text-dark-primary">
                  {lastScore.toLocaleString()}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Final Score
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-headline-md text-light-success dark:text-dark-success">
                  +{lastXp} XP
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Earned
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-2">
              {!isOrbital && levelIdx < CIRCUIT_LEVELS.length - 1 && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => startCircuitGame(levelIdx + 1)}
                >
                  Next level
                </Button>
              )}
              {isOrbital && stageIdx < ORBITAL_STAGES.length - 1 && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => startOrbitalGame(stageIdx + 1)}
                >
                  Next stage
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  isOrbital ? startOrbitalGame(stageIdx) : startCircuitGame(levelIdx)
                }
              >
                Play again
              </Button>
              <Link to="/learning/games">
                <Button variant="ghost">Return to leaderboards</Button>
              </Link>
            </div>
          </Card>
        ) : !isOrbital ? (
          /* ACTIVE PLAY: Circuit Path */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-start">
            <Card surface="low" className="md:col-span-2 flex flex-col items-center gap-gutter-lg py-6 sm:py-8">
              <div
                className="grid gap-2 sm:gap-3 w-full max-w-[340px]"
                style={{
                  gridTemplateColumns: `repeat(${levelConfig.size}, minmax(0, 1fr))`,
                }}
              >
                {grid.map((row, rIdx) =>
                  row.map((isPowered, cIdx) => (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      aria-label={`Node ${rIdx + 1}-${cIdx + 1} ${isPowered ? 'on' : 'off'}`}
                      onClick={() => handleCircuitCellClick(rIdx, cIdx)}
                      className={`w-full aspect-square min-h-[48px] rounded-lg border font-mono text-title-md transition-transform active:scale-95 flex flex-col items-center justify-center gap-0.5 sm:gap-1 cursor-pointer ${
                        isPowered
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
                      }`}
                    >
                      <MaterialIcon
                        name={isPowered ? 'bolt' : 'power_off'}
                        size="md"
                      />
                      <span className="text-mono-sm tabular-nums">
                        {isPowered ? '1' : '0'}
                      </span>
                    </button>
                  )),
                )}
              </div>

              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {poweredNodes} / {totalNodes} circuit nodes powered
              </span>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md">Level Select &amp; Controls</h2>
              <div className="flex flex-wrap gap-1.5">
                {CIRCUIT_LEVELS.map((cfg, idx) => (
                  <Button
                    key={cfg.level}
                    type="button"
                    size="sm"
                    variant={idx === levelIdx ? 'primary' : 'secondary'}
                    onClick={() => startCircuitGame(idx)}
                  >
                    L{cfg.level}
                  </Button>
                ))}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Every node toggle flips itself and adjacent N/S/E/W conduits. Reach 100% power to record your score.
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => startCircuitGame(levelIdx)}
              >
                <MaterialIcon name="refresh" size="sm" />
                <span>Reset board</span>
              </Button>
            </Card>
          </div>
        ) : (
          /* ACTIVE PLAY: Orbital Mechanics Quest */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-start">
            <Card surface="low" padding="none" className="md:col-span-2 overflow-hidden">
              <svg
                viewBox="0 0 520 320"
                className="w-full h-auto bg-[#0B0F17] block"
                role="img"
                aria-label="Orbital Mechanics Simulation Canvas"
              >
                {/* Gravity well rings */}
                <circle
                  cx={orbitalStage.planetX}
                  cy={orbitalStage.planetY}
                  r={78}
                  fill="none"
                  stroke="#334155"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={orbitalStage.planetX}
                  cy={orbitalStage.planetY}
                  r={125}
                  fill="none"
                  stroke="#1E293B"
                  strokeDasharray="3 6"
                />

                {/* Target Beacon */}
                <circle
                  cx={orbitalStage.beaconX}
                  cy={orbitalStage.beaconY}
                  r={orbitalStage.beaconRadius}
                  fill="rgba(74, 222, 128, 0.12)"
                  stroke="#4ADE80"
                  strokeWidth="2"
                />
                <circle
                  cx={orbitalStage.beaconX}
                  cy={orbitalStage.beaconY}
                  r={5}
                  fill="#4ADE80"
                />

                {/* Planet Core */}
                <circle
                  cx={orbitalStage.planetX}
                  cy={orbitalStage.planetY}
                  r={32}
                  fill="#1E293B"
                  stroke="#60A5FA"
                  strokeWidth="2"
                />

                {/* Aim Guide Vector before launch */}
                {!probeFlying && (
                  <line
                    x1={75}
                    y1={160}
                    x2={75 + Math.cos((launchAngle * Math.PI) / 180) * (35 + thrustPct * 0.5)}
                    y2={160 + Math.sin((launchAngle * Math.PI) / 180) * (35 + thrustPct * 0.5)}
                    stroke="#60A5FA"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Probe Trajectory Trail */}
                {trail.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#60A5FA"
                    strokeWidth="2"
                    points={trail.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                  />
                )}

                {/* Probe */}
                <circle cx={probePos.x} cy={probePos.y} r={7} fill="#93C5FD" />
              </svg>

              <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {orbitalFeedback ||
                    'Aim trajectory toward the green telemetry ring around the planet.'}
                </span>
                <Badge variant={probeFlying ? 'warning' : 'neutral'}>
                  {probeFlying ? 'In flight' : 'Ready'}
                </Badge>
              </div>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md">Flight Telemetry</h2>

              <div className="flex flex-wrap gap-1.5">
                {ORBITAL_STAGES.map((st, idx) => (
                  <Button
                    key={st.stage}
                    type="button"
                    size="sm"
                    variant={idx === stageIdx ? 'primary' : 'secondary'}
                    onClick={() => startOrbitalGame(idx)}
                  >
                    Stage {st.stage}
                  </Button>
                ))}
              </div>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-label text-label-md">
                  <span>Launch angle</span>
                  <span className="font-mono tabular-nums">{launchAngle}°</span>
                </div>
                <input
                  type="range"
                  min={-75}
                  max={75}
                  value={launchAngle}
                  disabled={probeFlying}
                  onChange={(e) => setLaunchAngle(Number(e.target.value))}
                  className="w-full min-h-[28px] accent-light-primary dark:accent-dark-primary cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-label text-label-md">
                  <span>Delta-V thrust</span>
                  <span className="font-mono tabular-nums">{thrustPct}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={thrustPct}
                  disabled={probeFlying}
                  onChange={(e) => setThrustPct(Number(e.target.value))}
                  className="w-full min-h-[28px] accent-light-primary dark:accent-dark-primary cursor-pointer"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs pt-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={probeFlying}
                  onClick={handleLaunchProbe}
                >
                  <MaterialIcon name="rocket_launch" size="sm" />
                  <span>Launch probe</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => startOrbitalGame(stageIdx)}
                >
                  Reset probe
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </FocusedShell>
  );
}
