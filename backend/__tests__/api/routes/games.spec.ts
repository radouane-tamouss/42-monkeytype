import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSpellingGame, SPELLING_LIVES } from "@monkeytype/util/spelling";

import games from "../../../src/api/routes/games";
import * as GamesDAL from "../../../src/dal/games";

vi.mock("../../../src/utils/require-uid", () => ({
  requireUid: vi.fn().mockResolvedValue("a"),
}));
vi.mock("../../../src/dal/user", () => ({
  getPartialUser: vi.fn().mockResolvedValue({ lbOptOut: false }),
}));
vi.mock("../../../src/dal/logs", () => ({
  addImportantLog: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../src/dal/games", () => ({
  saveScore: vi.fn().mockResolvedValue(true),
  savePlay: vi.fn().mockResolvedValue(undefined),
  getPlayBoard: vi.fn().mockResolvedValue({ entries: [], me: null }),
  getBoard: vi.fn().mockResolvedValue({ entries: [], me: { rank: 2 } }),
}));

const app = express().use(express.json()).use("/games", games);

describe("game routes", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.mocked(GamesDAL.saveScore).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function start(): Promise<string[]> {
    const started = await request(app)
      .post("/games/spelling/start")
      .send({ level: "easy" })
      .expect(200);
    await request(app).post("/games/spelling/begin").expect(200);
    const game = createSpellingGame(started.body.data.seed as number, "easy");
    const answers = [game.word];
    game.answer(game.word);
    for (let i = 0; i < SPELLING_LIVES; i++) answers.push("x");
    return answers;
  }

  it("saves the score it works out itself, once", async () => {
    const answers = await start();
    vi.advanceTimersByTime(10_000);
    const saved = await request(app)
      .post("/games/spelling/run")
      .send({ answers, score: 999 })
      .expect(200);
    expect(saved.body.data).toEqual({ score: 1, newBest: true, rank: 2 });
    await request(app)
      .post("/games/spelling/run")
      .send({ answers })
      .expect(409);
    expect(GamesDAL.saveScore).toHaveBeenCalledTimes(1);
  });

  it("refuses answers that come too fast", async () => {
    const answers = await start();
    await request(app)
      .post("/games/spelling/run")
      .send({ answers })
      .expect(422);
    expect(GamesDAL.saveScore).not.toHaveBeenCalled();
  });

  it("refuses a game it doesn't know", async () => {
    await request(app).post("/games/chess/start").expect(404);
  });

  it("keeps a browser game's score, if it could be a real one", async () => {
    await request(app)
      .post("/games/snake/score")
      .send({ score: 120 })
      .expect(200);
    for (const score of [0, -5, 1.5, 10_000_000, "120"]) {
      await request(app).post("/games/snake/score").send({ score }).expect(400);
    }
    await request(app)
      .post("/games/sprint/score")
      .send({ score: 120 })
      .expect(404);
    expect(GamesDAL.savePlay).toHaveBeenCalledTimes(1);
    await request(app).get("/games/snake/scores?scope=daily").expect(200);
  });
});
