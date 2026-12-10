import {
  RaceCreateSchema,
  RaceProgressSchema,
  RaceResultSchema,
  RaceStartSchema,
  RaceWordCountSchema,
} from "@monkeytype/schemas/race";
import { Request, Response, Router } from "express";
import { RateLimiterMemory } from "rate-limiter-flexible";

import * as UserDAL from "../../dal/user";
import { REQUEST_MULTIPLIER } from "../../middlewares/rate-limit";
import {
  getRaceLeaderboard,
  getRaceRank,
  submitRaceScore,
} from "../../services/race-leaderboard";
import {
  createRoom,
  getLobby,
  joinRoom,
  leaveRooms,
  RaceRoomError,
  startRace,
  updateRoom,
} from "../../services/race-rooms";
import { getErrorMessage } from "../../utils/error";
import Logger from "../../utils/logger";
import { requireUid } from "../../utils/require-uid";

const router = Router();

// a racer polls under twice a second, so this leaves room for two tabs
const limiter = new RateLimiterMemory({
  points: 300 * REQUEST_MULTIPLIER,
  duration: 60,
});

/** Runs a handler for a signed in user and answers with what it returns. */
function handle(
  action: (uid: string, req: Request) => Promise<unknown>,
): (req: Request, res: Response) => Promise<void> {
  return async (req, res) => {
    const uid = await requireUid(req, res);
    if (uid === undefined) return;
    try {
      await limiter.consume(uid);
    } catch {
      res.status(429).json({ message: "Too many requests, slow down" });
      return;
    }
    try {
      res.json({ message: "ok", data: await action(uid, req) });
    } catch (e) {
      if (e instanceof RaceRoomError) {
        res.status(e.status).json({ message: e.message });
        return;
      }
      Logger.error(`Race request failed: ${getErrorMessage(e)}`);
      res.status(500).json({ message: "Race request failed" });
    }
  };
}

function parse<T>(
  schema: { safeParse: (value: unknown) => { success: boolean; data?: T } },
  value: unknown,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new RaceRoomError(400, "Invalid request");
  return parsed.data as T;
}

async function nameOf(uid: string): Promise<string> {
  const user = await UserDAL.getPartialUser(uid, "race room", ["name"]);
  return user.name;
}

const codeOf = (req: Request): string =>
  String(req.params["code"]).toLowerCase();

router.get("/leaderboard", async (req, res) => {
  if ((await requireUid(req, res)) === undefined) return;

  const words = RaceWordCountSchema.safeParse(Number(req.query["words"]));
  if (!words.success) {
    res.status(400).json({ message: "Invalid word count" });
    return;
  }
  const page = Math.max(0, Number(req.query["page"] ?? 0) || 0);
  const pageSize = Math.min(
    50,
    Math.max(1, Number(req.query["pageSize"] ?? 10) || 10),
  );
  const board = await getRaceLeaderboard(words.data, page, pageSize);
  res.json({ message: "Race leaderboard retrieved", data: board });
});

router.get(
  "/rank",
  handle(async (uid, req) =>
    getRaceRank(uid, parse(RaceWordCountSchema, Number(req.query["words"]))),
  ),
);

router.post(
  "/result",
  handle(async (uid, req) => {
    const run = parse(RaceResultSchema, req.body);
    // soft ceiling so obvious cheats bounce without a full replay
    if (run.wpm > 350) throw new RaceRoomError(422, "Result rejected");
    return { rank: await submitRaceScore(uid, run) };
  }),
);

router.post(
  "/lobby",
  handle(async (uid) => getLobby(uid)),
);

router.post(
  "/rooms",
  handle(async (uid, req) => {
    const { wordCount } = parse(RaceCreateSchema, req.body);
    return createRoom(uid, await nameOf(uid), wordCount);
  }),
);

router.post(
  "/rooms/:code/join",
  handle(async (uid, req) => joinRoom(codeOf(req), uid, await nameOf(uid))),
);

router.post(
  "/rooms/:code/start",
  handle(async (uid, req) =>
    startRace(codeOf(req), uid, parse(RaceStartSchema, req.body).words),
  ),
);

router.post(
  "/rooms/:code/poll",
  handle(async (uid, req) => {
    const { room, finished } = updateRoom(
      codeOf(req),
      uid,
      parse(RaceProgressSchema, req.body),
    );
    if (finished !== undefined) {
      // the race goes on even when the board cannot be written
      await submitRaceScore(uid, finished).catch((e: unknown) =>
        Logger.error(`Race score failed: ${getErrorMessage(e)}`),
      );
    }
    return room;
  }),
);

router.post(
  "/leave",
  handle(async (uid) => {
    leaveRooms(uid);
    return null;
  }),
);

export default router;
