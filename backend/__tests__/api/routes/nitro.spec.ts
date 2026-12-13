import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NITRO_DURATION_MS, NitroKey, NitroRace } from "@monkeytype/util/nitro";

import nitro from "../../../src/api/routes/nitro";
import * as NitroDAL from "../../../src/dal/nitro";
import { addImportantLog } from "../../../src/dal/logs";
import { getNitroDay } from "../../../src/services/nitro";

vi.mock("../../../src/utils/require-uid", () => ({
  requireUid: vi.fn().mockResolvedValue("a"),
}));
vi.mock("../../../src/dal/user", () => ({
  getPartialUser: vi.fn().mockResolvedValue({ lbOptOut: false }),
}));
vi.mock("../../../src/dal/logs", () => ({
  addImportantLog: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../src/dal/nitro", () => ({
  getScore: vi.fn().mockResolvedValue(null),
  saveRun: vi.fn().mockResolvedValue(true),
  getBoard: vi.fn().mockResolvedValue({ entries: [], me: { rank: 3 } }),
}));

const app = express().use(express.json()).use("/nitro", nitro);

/** A typist with uneven pauses, who types the words in order. */
function human(seed: number): NitroKey[] {
  const race = new NitroRace(seed);
  const keys: NitroKey[] = [];
  let t = 100;
  let n = 0;
  while (t < NITRO_DURATION_MS) {
    race.advanceTo(t - (t % 10));
    // finish the word being typed, or start the one in the middle lane
    const lane = race.target >= 0 ? race.target : 1;
    const word = race.words[lane] as string;
    const key = word.charAt(race.target >= 0 ? race.typed : 0);
    keys.push({ t, c: key });
    race.press(t, key);
    n++;
    t += 100 + ((n * 7919) % 401);
  }
  return keys;
}

describe("nitro routes", () => {
  const day = getNitroDay();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.mocked(NitroDAL.getScore).mockResolvedValue(null);
    vi.mocked(NitroDAL.saveRun).mockClear();
    vi.mocked(addImportantLog).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Starts a race, presses the first key, and lets a minute go by. */
  async function race(): Promise<number> {
    const started = await request(app).post("/nitro/start").expect(200);
    await request(app).post("/nitro/begin").expect(200);
    vi.advanceTimersByTime(61_000);
    return started.body.data.seed as number;
  }

  it("gives every race its own seed", async () => {
    const first = await request(app).post("/nitro/start").expect(200);
    const second = await request(app).post("/nitro/start").expect(200);
    expect(first.body.data).toMatchObject({ day, bestM: null });
    expect(first.body.data.seed).not.toBe(second.body.data.seed);
  });

  it("scores a race by playing it back, not by what the browser says", async () => {
    const seed = await race();
    const response = await request(app)
      .post("/nitro/run")
      .send({ keys: human(seed), distanceM: 99_999 })
      .expect(200);

    expect(response.body.data.distanceM).toBeGreaterThan(0);
    expect(response.body.data.distanceM).toBeLessThan(99_999);
    expect(response.body.data).toMatchObject({ newBest: true, rank: 3 });
    expect(NitroDAL.saveRun).toHaveBeenCalledOnce();
  });

  it("keeps the difficulty of a race and rejects unknown ones", async () => {
    const easy = await request(app)
      .post("/nitro/start")
      .send({ difficulty: "easy" })
      .expect(200);
    expect(easy.body.data.difficulty).toBe("easy");
    await request(app)
      .post("/nitro/start")
      .send({ difficulty: "insane" })
      .expect(400);
    await request(app)
      .get("/nitro/leaderboard?scope=daily&difficulty=insane")
      .expect(400);
  });

  it("takes a race's result only once", async () => {
    const seed = await race();
    const keys = human(seed);
    await request(app).post("/nitro/run").send({ keys }).expect(200);
    await request(app).post("/nitro/run").send({ keys }).expect(409);
  });

  it("refuses a result that comes before the race could be over", async () => {
    const started = await request(app).post("/nitro/start").expect(200);
    await request(app).post("/nitro/begin").expect(200);
    vi.advanceTimersByTime(10_000);
    await request(app)
      .post("/nitro/run")
      .send({ keys: human(started.body.data.seed) })
      .expect(422);
    expect(NitroDAL.saveRun).not.toHaveBeenCalled();
  });

  it("refuses a result without a race", async () => {
    await request(app).post("/nitro/run").send({ keys: [] }).expect(409);
  });

  it("refuses keys that can't come from a person and logs them", async () => {
    await race();
    const script = Array.from({ length: 400 }, (_, i) => ({
      t: 100 + i * 30,
      c: "a",
    }));
    await request(app).post("/nitro/run").send({ keys: script }).expect(422);
    expect(NitroDAL.saveRun).not.toHaveBeenCalled();
    expect(addImportantLog).toHaveBeenCalledWith(
      "nitro_rejected",
      expect.objectContaining({ day }),
      "a",
    );
  });

  it("refuses bad requests", async () => {
    await request(app).post("/nitro/run").send({ day: "today" }).expect(400);
    await request(app).get("/nitro/leaderboard?scope=forever").expect(400);
    await request(app).get("/nitro/leaderboard?scope=daily").expect(200);
  });
});
