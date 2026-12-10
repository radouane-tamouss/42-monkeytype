export type AttackDifficulty = "easy" | "normal" | "expert";

export type AttackShipKind =
  | "fighter"
  | "scout"
  | "launcher"
  | "carrier"
  | "shuttle"
  | "drone";

export type AttackDifficultyConfig = {
  lives: number;
  minLen: number;
  maxLen: number;
  /** Fraction of the approach distance traveled per second at wave 1. */
  baseSpeed: number;
  spawnIntervalMs: number;
  maxTargets: number;
  /** Main ships launched per wave (not drones/shuttles). */
  shipsPerWave: number;
  speedScalePerWave: number;
  spawnScalePerWave: number;
  /** Expert-style carriers appear from this wave onward. */
  carrierFromWave: number;
  /** Intermediate launchers appear from this wave onward. */
  launcherFromWave: number;
  dronesPerCarrier: number;
  shuttleIntervalMs: number;
};

export const ATTACK_DIFFICULTIES: Record<
  AttackDifficulty,
  AttackDifficultyConfig
> = {
  easy: {
    lives: 5,
    minLen: 2,
    maxLen: 4,
    baseSpeed: 0.075,
    spawnIntervalMs: 1600,
    maxTargets: 6,
    shipsPerWave: 8,
    speedScalePerWave: 1.06,
    spawnScalePerWave: 0.94,
    carrierFromWave: 99,
    launcherFromWave: 4,
    dronesPerCarrier: 0,
    shuttleIntervalMs: 3200,
  },
  normal: {
    lives: 4,
    minLen: 3,
    maxLen: 6,
    baseSpeed: 0.11,
    spawnIntervalMs: 1200,
    maxTargets: 8,
    shipsPerWave: 7,
    speedScalePerWave: 1.08,
    spawnScalePerWave: 0.92,
    carrierFromWave: 3,
    launcherFromWave: 2,
    dronesPerCarrier: 4,
    shuttleIntervalMs: 2600,
  },
  expert: {
    lives: 3,
    minLen: 4,
    maxLen: 10,
    baseSpeed: 0.16,
    spawnIntervalMs: 900,
    maxTargets: 10,
    shipsPerWave: 6,
    speedScalePerWave: 1.1,
    spawnScalePerWave: 0.9,
    carrierFromWave: 1,
    launcherFromWave: 1,
    dronesPerCarrier: 6,
    shuttleIntervalMs: 2000,
  },
};

export const SHIP_SPEED: Record<AttackShipKind, number> = {
  fighter: 1,
  scout: 1.35,
  launcher: 0.85,
  carrier: 0.62,
  shuttle: 1.45,
  drone: 1.55,
};
