export const ARCADE_LEVEL_STEP_XP = 500;

export interface ArcadeLevelInfo {
  level: number;
  levelXp: number;
  xpToNextLevel: number;
  levelProgress: number;
}

/**
 * Arcade achievements carry xpReward values; there is no stored "level" in the
 * service layer, so the level is derived honestly from earned achievement XP.
 */
export function deriveArcadeLevel(totalXp: number): ArcadeLevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const level = Math.floor(safeXp / ARCADE_LEVEL_STEP_XP) + 1;
  const levelXp = safeXp % ARCADE_LEVEL_STEP_XP;
  return {
    level,
    levelXp,
    xpToNextLevel: ARCADE_LEVEL_STEP_XP - levelXp,
    levelProgress: levelXp / ARCADE_LEVEL_STEP_XP,
  };
}

export function totalEarnedXp(
  achievements: Array<{ xpReward: number; earnedAt: string | null }>,
): number {
  return achievements
    .filter((a) => Boolean(a.earnedAt))
    .reduce((sum, a) => sum + a.xpReward, 0);
}
