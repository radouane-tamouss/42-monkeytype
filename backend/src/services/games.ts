import { randomInt } from "node:crypto";

import { GameLevel, ScoreGame } from "@monkeytype/schemas/games";

import * as RedisClient from "../init/redis";

const RUN_TTL_SECONDS = 2 * 60 * 60;

export type GameRun = {
  seed: number;
  level: GameLevel;
  begunAt: number | null;
};

/** Used when there is no Redis, like on a laptop. */
const memory = new Map<string, GameRun>();

function key(game: ScoreGame, uid: string): string {
  return `monkeytype:${game}:run:${uid}`;
}

async function save(id: string, run: GameRun): Promise<void> {
  const connection = RedisClient.getConnection();
  if (!connection) {
    memory.set(id, run);
    return;
  }
  await connection.set(id, JSON.stringify(run), "EX", RUN_TTL_SECONDS);
}

async function load(id: string): Promise<GameRun | null> {
  const connection = RedisClient.getConnection();
  if (!connection) return memory.get(id) ?? null;
  const raw = await connection.get(id);
  return raw === null ? null : (JSON.parse(raw) as GameRun);
}

export async function issueGame(
  game: ScoreGame,
  uid: string,
  level: GameLevel,
): Promise<number> {
  const seed = randomInt(1, 2 ** 31);
  await save(key(game, uid), { seed, level, begunAt: null });
  return seed;
}

/** The clock starts. It can't be moved once running. */
export async function beginGame(
  game: ScoreGame,
  uid: string,
  now: number,
): Promise<boolean> {
  const run = await load(key(game, uid));
  if (run === null) return false;
  if (run.begunAt === null) {
    await save(key(game, uid), { ...run, begunAt: now });
  }
  return true;
}

/** Hands over the game once. A result can't be sent twice. */
export async function takeGame(
  game: ScoreGame,
  uid: string,
): Promise<(GameRun & { begunAt: number }) | null> {
  const id = key(game, uid);
  const run = await load(id);
  if (run?.begunAt === null || run === null) return null;
  const connection = RedisClient.getConnection();
  if (!connection) memory.delete(id);
  else await connection.del(id);
  return { ...run, begunAt: run.begunAt };
}
