import {
  GameLevelSchema,
  GameRunResult,
  GameStart,
  ScoreGame,
  ScoreGameSchema,
  SpellingRunSchema,
  SprintRunSchema,
} from "@monkeytype/schemas/games";
import { NitroScopeSchema } from "@monkeytype/schemas/nitro";
import {
  SPELLING_MIN_ANSWER_MS,
  replaySpelling,
} from "@monkeytype/util/spelling";
import { isScore, SCORE_GAMES } from "@monkeytype/util/score-games";
import { replaySprint, sprintKeyProblems } from "@monkeytype/util/sprint";
import { Request, Response, Router } from "express";

import * as GamesDAL from "../../dal/games";
import { addImportantLog } from "../../dal/logs";
import * as UserDAL from "../../dal/user";
import { beginGame, issueGame, takeGame } from "../../services/games";
import { getNitroDay as getDay } from "../../services/nitro";
import { getErrorMessage } from "../../utils/error";
import Logger from "../../utils/logger";
import { requireUid } from "../../utils/require-uid";

/** A sprint lasts a minute: a result that comes sooner isn't one. */
const MIN_SPRINT_MS = 55_000;

const router = Router();

/** The signed in student and the game in the url, or an answered request. */
async function context(
  req: Request,
  res: Response,
): Promise<{ uid: string; game: ScoreGame } | undefined> {
  const uid = await requireUid(req, res);
  if (uid === undefined) return undefined;
  const game = ScoreGameSchema.safeParse(req.params["game"]);
  if (!game.success) {
    res.status(404).json({ message: "No such game" });
    return undefined;
  }
  return { uid, game: game.data };
}

/** The signed in student and a browser game, or an answered request. */
async function playContext(
  req: Request,
  res: Response,
): Promise<{ uid: string; game: string } | undefined> {
  const uid = await requireUid(req, res);
  if (uid === undefined) return undefined;
  const game = req.params["game"];
  if (typeof game !== "string" || !SCORE_GAMES.includes(game)) {
    res.status(404).json({ message: "No such game" });
    return undefined;
  }
  return { uid, game };
}

/**
 * A score from a browser game. Unlike spelling and sprint nothing is replayed,
 * so these boards are only as honest as the browser.
 */
router.post("/:game/score", async (req, res) => {
  const it = await playContext(req, res);
  if (it === undefined) return;

  const score = (req.body as { score?: unknown } | undefined)?.score;
  if (!isScore(score)) {
    res.status(400).json({ message: "Invalid score" });
    return;
  }
  const now = Date.now();
  await GamesDAL.savePlay({
    ...it,
    day: getDay(now),
    score,
    timestamp: now,
  });
  res.json({ message: "Score saved", data: null });
});

router.get("/:game/scores", async (req, res) => {
  const it = await playContext(req, res);
  if (it === undefined) return;

  const scope = NitroScopeSchema.safeParse(req.query["scope"]);
  if (!scope.success) {
    res.status(400).json({ message: "Invalid leaderboard" });
    return;
  }
  const data = await GamesDAL.getPlayBoard(
    it.game,
    scope.data,
    getDay(),
    it.uid,
  );
  res.json({ message: "Leaderboard retrieved", data });
});

router.post("/:game/start", async (req, res) => {
  const it = await context(req, res);
  if (it === undefined) return;

  const level = GameLevelSchema.safeParse(
    (req.body as { level?: unknown } | undefined)?.level,
  );
  if (!level.success) {
    res.status(400).json({ message: "Invalid level" });
    return;
  }
  const data: GameStart = {
    seed: await issueGame(
      it.game,
      it.uid,
      it.game === "sprint" ? "normal" : level.data,
    ),
  };
  res.json({ message: "Game started", data });
});

router.post("/:game/begin", async (req, res) => {
  const it = await context(req, res);
  if (it === undefined) return;

  if (!(await beginGame(it.game, it.uid, Date.now()))) {
    res.status(409).json({ message: "Start a game first" });
    return;
  }
  res.json({ message: "Game begun", data: null });
});

router.get("/:game/leaderboard", async (req, res) => {
  const it = await context(req, res);
  if (it === undefined) return;

  const scope = NitroScopeSchema.safeParse(req.query["scope"]);
  const level = GameLevelSchema.safeParse(req.query["level"]);
  if (!scope.success || !level.success) {
    res.status(400).json({ message: "Invalid leaderboard" });
    return;
  }
  const data = await GamesDAL.getBoard(
    it.game,
    level.data,
    scope.data,
    getDay(),
    it.uid,
  );
  res.json({ message: "Leaderboard retrieved", data });
});

/**
 * A finished game. The score is not taken from the browser: the server plays
 * the keys or answers back on the seed it gave out. Each seed works once.
 */
router.post("/:game/run", async (req, res) => {
  const it = await context(req, res);
  if (it === undefined) return;
  const { uid, game } = it;

  const spelling =
    game === "spelling" ? SpellingRunSchema.safeParse(req.body) : undefined;
  const sprint =
    game === "sprint" ? SprintRunSchema.safeParse(req.body) : undefined;
  if (spelling?.success === false || sprint?.success === false) {
    res.status(400).json({ message: "Invalid game" });
    return;
  }

  const now = Date.now();
  const reject = async (problems: string[]): Promise<void> => {
    await addImportantLog("game_rejected", { game, problems }, uid);
    res.status(422).json({ message: "Game failed validation" });
  };

  try {
    const taken = await takeGame(game, uid);
    if (taken === null) {
      res.status(409).json({ message: "Start a game first" });
      return;
    }
    const age = now - taken.begunAt;

    let outcome: { score: number; accuracy: number };
    if (spelling !== undefined) {
      const { answers } = spelling.data;
      if (age < answers.length * SPELLING_MIN_ANSWER_MS) {
        await reject(["answered faster than a person"]);
        return;
      }
      const replayed = replaySpelling(taken.seed, taken.level, answers);
      if (replayed === null) {
        await reject(["not a finished game"]);
        return;
      }
      outcome = replayed;
    } else {
      const keys = sprint?.data.keys ?? [];
      const problems = sprintKeyProblems(keys);
      if (age < MIN_SPRINT_MS) problems.push("the sprint isn't over yet");
      if (problems.length > 0) {
        await reject(problems);
        return;
      }
      outcome = replaySprint(taken.seed, keys);
    }

    const day = getDay(now);
    const newBest = await GamesDAL.saveScore({
      uid,
      game,
      level: taken.level,
      day,
      ...outcome,
      timestamp: now,
    });
    const user = await UserDAL.getPartialUser(uid, "game run", ["lbOptOut"]);
    const board =
      user.lbOptOut === true
        ? null
        : await GamesDAL.getBoard(game, taken.level, "daily", day, uid);
    const data: GameRunResult = {
      score: outcome.score,
      newBest,
      rank: board?.me?.rank ?? null,
    };
    res.json({ message: "Game saved", data });
  } catch (e) {
    Logger.error(`${game} failed: ${getErrorMessage(e)}`);
    res.status(500).json({ message: "Failed to save the game" });
  }
});

export default router;
