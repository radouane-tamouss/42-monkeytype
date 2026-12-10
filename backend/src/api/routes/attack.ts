import {
  AttackDifficultySchema,
  AttackResultSchema,
} from "@monkeytype/schemas/attack";
import { Router } from "express";

import * as UserDAL from "../../dal/user";
import {
  getAttackLeaderboard,
  getAttackRank,
  submitAttackScore,
} from "../../services/attack-leaderboard";
import { getErrorMessage } from "../../utils/error";
import Logger from "../../utils/logger";
import { requireUid } from "../../utils/require-uid";

const router = Router();

router.get("/leaderboard", async (req, res) => {
  if ((await requireUid(req, res)) === undefined) return;

  const difficulty = AttackDifficultySchema.safeParse(req.query["difficulty"]);
  if (!difficulty.success) {
    res.status(400).json({ message: "Invalid difficulty" });
    return;
  }
  const page = Math.max(0, Number(req.query["page"] ?? 0) || 0);
  const pageSize = Math.min(
    50,
    Math.max(1, Number(req.query["pageSize"] ?? 10) || 10),
  );
  const board = await getAttackLeaderboard(difficulty.data, page, pageSize);
  res.json({ message: "Attack leaderboard retrieved", data: board });
});

router.get("/rank", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  const difficulty = AttackDifficultySchema.safeParse(req.query["difficulty"]);
  if (!difficulty.success) {
    res.status(400).json({ message: "Invalid difficulty" });
    return;
  }

  const rank = await getAttackRank(uid, difficulty.data);
  res.json({ message: "Attack rank retrieved", data: rank });
});

router.post("/result", async (req, res) => {
  const uid = await requireUid(req, res);
  if (uid === undefined) return;

  const body = AttackResultSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: "Invalid attack result" });
    return;
  }

  const run = body.data;
  if (!isPlausible(run.score, run.wpm, run.elapsedMs)) {
    res.status(422).json({ message: "Attack result failed validation" });
    return;
  }

  try {
    const user = await UserDAL.getPartialUser(uid, "attack result", [
      "name",
      "ftAvatar",
      "ftCampus",
      "ftPromo",
      "discordAvatar",
      "lbOptOut",
    ]);
    if (user.lbOptOut === true) {
      res.json({
        message: "Leaderboards opted out",
        data: { rank: -1 },
      });
      return;
    }

    const rank = await submitAttackScore({
      uid,
      name: user.name,
      score: run.score,
      wave: run.wave,
      wpm: run.wpm,
      acc: run.acc,
      difficulty: run.difficulty,
      timestamp: Date.now(),
      ftAvatar: user.ftAvatar,
      ftCampus: user.ftCampus,
      ftPromo: user.ftPromo,
      discordAvatar: user.discordAvatar,
    });

    res.json({ message: "Attack result saved", data: { rank } });
  } catch (e) {
    Logger.error(`Attack result failed: ${getErrorMessage(e)}`);
    res.status(500).json({ message: "Failed to save attack result" });
  }
});

/**
 * Soft ceilings so obvious cheats bounce without full replay. A word scores 10
 * per letter plus 2 per word of combo, which the letters typed put a bound on.
 */
function isPlausible(score: number, wpm: number, elapsedMs: number): boolean {
  if (wpm > 350) return false;
  if (elapsedMs < 500) return false;
  // wpm arrives rounded, so allow for one more
  const chars = Math.ceil(((wpm + 1) * 5 * elapsedMs) / 60_000);
  return score <= chars * (chars + 11);
}

export default router;
