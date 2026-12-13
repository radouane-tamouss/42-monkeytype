import { randomInt } from "node:crypto";

import { NitroDifficulty } from "@monkeytype/schemas/nitro";
import {
  NitroKey,
  NitroOutcome,
  nitroKeyProblems,
  replayNitro,
} from "@monkeytype/util/nitro";

import * as RedisClient from "../init/redis";

/** The day a race counts for, in UTC so every campus shares the boards. */
export function getNitroDay(now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** A race lasts a minute: a result that comes sooner can't be a real race. */
export const MIN_RACE_MS = 55_000;
const MAX_RACE_MS = 15 * 60 * 1000;
const RUN_TTL_SECONDS = 60 * 60;

type Run = {
  seed: number;
  difficulty?: NitroDifficulty;
  begunAt: number | null;
};

/** Used when there is no Redis, like on a laptop. */
const memory = new Map<string, Run>();

function key(uid: string): string {
  return `monkeytype:nitro:run:${uid}`;
}

async function load(uid: string): Promise<Run | null> {
  const connection = RedisClient.getConnection();
  if (!connection) return memory.get(uid) ?? null;
  const raw = await connection.get(key(uid));
  return raw === null ? null : (JSON.parse(raw) as Run);
}

async function save(uid: string, run: Run): Promise<void> {
  const connection = RedisClient.getConnection();
  if (!connection) {
    memory.set(uid, run);
    return;
  }
  await connection.set(key(uid), JSON.stringify(run), "EX", RUN_TTL_SECONDS);
}

async function remove(uid: string): Promise<void> {
  const connection = RedisClient.getConnection();
  if (!connection) {
    memory.delete(uid);
    return;
  }
  await connection.del(key(uid));
}

/** A new road for the student: their words and traffic come from this seed. */
export async function issueRun(
  uid: string,
  difficulty: NitroDifficulty,
): Promise<number> {
  const seed = randomInt(1, 2 ** 31);
  await save(uid, { seed, difficulty, begunAt: null });
  return seed;
}

/** The student pressed their first key: the race clock starts. */
export async function beginRun(uid: string, now: number): Promise<boolean> {
  const run = await load(uid);
  if (run === null) return false;
  await save(uid, { ...run, begunAt: now });
  return true;
}

export type TakenRun =
  | { ok: true; seed: number; difficulty: NitroDifficulty }
  | { ok: false; reason: "none" | "early" | "stale" };

/** Hands over the race's seed once. A result can't be sent twice. */
export async function takeRun(uid: string, now: number): Promise<TakenRun> {
  const run = await load(uid);
  const begunAt = run?.begunAt ?? null;
  if (run === null || begunAt === null) {
    return { ok: false, reason: "none" };
  }
  await remove(uid);
  const age = now - begunAt;
  if (age < MIN_RACE_MS) return { ok: false, reason: "early" };
  if (age > MAX_RACE_MS) return { ok: false, reason: "stale" };
  return { ok: true, seed: run.seed, difficulty: run.difficulty ?? "hard" };
}

export type NitroVerdict =
  | { ok: true; outcome: NitroOutcome }
  | { ok: false; problems: string[] };

/** Plays the keys back on the race's seed, unless they can't be a person's. */
export function judgeNitroRun(
  seed: number,
  keys: NitroKey[],
  difficulty: NitroDifficulty,
): NitroVerdict {
  const problems = nitroKeyProblems(keys);
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, outcome: replayNitro(seed, keys, difficulty) };
}
