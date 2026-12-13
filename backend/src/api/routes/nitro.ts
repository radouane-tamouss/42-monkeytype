import {
  NitroBoard,
  NitroDifficultySchema,
  NitroStart,
  NitroRunResult,
  NitroRunSchema,
  NitroScopeSchema,
} from "@monkeytype/schemas/nitro";
import { Router } from "express";

import { addImportantLog } from "../../dal/logs";
import * as NitroDAL from "../../dal/nitro";
import * as UserDAL from "../../dal/user";
import {
  beginRun,
  getNitroDay,
  issueRun,
  judgeNitroRun,
  takeRun,
} from "../../services/nitro";
import { getErrorMessage } from "../../utils/error";
import Logger from "../../utils/logger";
import { requireUid } from "../../utils/require-uid";

const router = Router();

/** A new race: its own seed, so every race has different words and traffic. */
router.post("/start", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  const level = NitroDifficultySchema.default("hard").safeParse(
    (req.body as { difficulty?: unknown } | undefined)?.difficulty,
  );
  if (!level.success) {
    res.status(400).json({ message: "Invalid difficulty" });
    return;
  }
  const difficulty = level.data;
  const day = getNitroDay();
  const [seed, score] = await Promise.all([
    issueRun(uid, difficulty),
    NitroDAL.getScore(uid, day, difficulty),
  ]);
  const data: NitroStart = {
    day,
    difficulty,
    seed,
    bestM: score?.distanceM ?? null,
  };
  res.json({ message: "Nitro race started", data });
});

/** The first key was pressed: from now the race has to last its minute. */
router.post("/begin", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  if (!(await beginRun(uid, Date.now()))) {
    res.status(409).json({ message: "Start a race first" });
    return;
  }
  res.json({ message: "Nitro race begun", data: null });
});

router.get("/leaderboard", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  const scope = NitroScopeSchema.safeParse(req.query["scope"]);
  if (!scope.success) {
    res.status(400).json({ message: "Invalid scope" });
    return;
  }
  const level = NitroDifficultySchema.default("hard").safeParse(
    req.query["difficulty"],
  );
  if (!level.success) {
    res.status(400).json({ message: "Invalid difficulty" });
    return;
  }
  const day = getNitroDay();
  const board = await NitroDAL.getBoard(scope.data, day, uid, level.data);
  const data: NitroBoard = { day, difficulty: level.data, ...board };
  res.json({ message: "Nitro leaderboard retrieved", data });
});

/**
 * A finished race. The score is not taken from the browser: the server plays
 * the keys back on the seed it gave out and records what comes out. Each seed
 * works once, and only after a minute has passed since the first key.
 */
router.post("/run", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  const body = NitroRunSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: "Invalid race" });
    return;
  }
  const { keys } = body.data;
  const now = Date.now();

  try {
    const taken = await takeRun(uid, now);
    if (!taken.ok) {
      res.status(taken.reason === "none" ? 409 : 422).json({
        message:
          taken.reason === "none"
            ? "Start a race first"
            : taken.reason === "early"
              ? "The race isn't over yet"
              : "This race expired, start a new one",
      });
      return;
    }

    const day = getNitroDay(now);
    const verdict = judgeNitroRun(taken.seed, keys, taken.difficulty);
    if (!verdict.ok) {
      await addImportantLog(
        "nitro_rejected",
        { problems: verdict.problems, keys: keys.length, day },
        uid,
      );
      res.status(422).json({ message: "Race failed validation" });
      return;
    }

    const previous = await NitroDAL.getScore(uid, day, taken.difficulty);
    const user = await UserDAL.getPartialUser(uid, "nitro run", ["lbOptOut"]);
    const { outcome } = verdict;
    const newBest = await NitroDAL.saveRun(
      {
        uid,
        day,
        difficulty: taken.difficulty,
        distanceM: outcome.distanceM,
        wordsDone: outcome.wordsDone,
        typos: outcome.typos,
        crashes: outcome.crashes,
        timestamp: now,
      },
      previous,
    );

    const board =
      user.lbOptOut === true
        ? null
        : await NitroDAL.getBoard("daily", day, uid, taken.difficulty);
    const data: NitroRunResult = {
      ...outcome,
      bestM: Math.max(outcome.distanceM, previous?.distanceM ?? 0),
      newBest,
      rank: board?.me?.rank ?? null,
    };
    res.json({ message: "Nitro race saved", data });
  } catch (e) {
    Logger.error(`Nitro race failed: ${getErrorMessage(e)}`);
    res.status(500).json({ message: "Failed to save the race" });
  }
});

export default router;
