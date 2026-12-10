import { z } from "zod";

export const RaceWordCountSchema = z.union([
  z.literal(10),
  z.literal(25),
  z.literal(50),
]);
export type RaceWordCount = z.infer<typeof RaceWordCountSchema>;

export const RacePhaseSchema = z.enum([
  "lobby",
  "countdown",
  "racing",
  "finished",
]);
export type RacePhase = z.infer<typeof RacePhaseSchema>;

/** A finished race against the computer. */
export const RaceResultSchema = z.object({
  words: RaceWordCountSchema,
  wpm: z.number().int().nonnegative().max(500),
  acc: z.number().nonnegative().max(100),
  elapsedMs: z.number().int().positive().max(180_000),
});
export type RaceResult = z.infer<typeof RaceResultSchema>;

export const RaceCreateSchema = z.object({ wordCount: RaceWordCountSchema });

export const RaceStartSchema = z.object({
  words: z
    .array(
      z
        .string()
        .max(32)
        .regex(/^[a-z]+$/),
    )
    .min(10)
    .max(50),
});

export const RaceProgressSchema = z.object({
  progress: z.number().min(0).max(1),
  acc: z.number().min(0).max(100),
});
export type RaceProgress = z.infer<typeof RaceProgressSchema>;

export type RacePlayer = {
  id: string;
  name: string;
  isYou: boolean;
  isHost: boolean;
  /** Joined before the current race started. */
  racing: boolean;
  progress: number;
  wpm: number;
  finishMs: number | null;
};

export type RaceRoom = {
  code: string;
  phase: RacePhase;
  wordCount: RaceWordCount;
  words: string[];
  /** Counts the races held in this room. */
  raceId: number;
  /** Time until the start, negative once the race is running. */
  startsInMs: number;
  players: RacePlayer[];
};

export type RaceLobby = {
  /** Other people in multiplayer right now. */
  online: number;
  rooms: {
    code: string;
    host: string;
    players: number;
    wordCount: RaceWordCount;
    racing: boolean;
  }[];
};
