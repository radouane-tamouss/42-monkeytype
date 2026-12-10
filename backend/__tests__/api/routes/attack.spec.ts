import express from "express";
import request from "supertest";
import { describe, it, vi } from "vitest";

import attack from "../../../src/api/routes/attack";

vi.mock("../../../src/utils/require-uid", () => ({
  requireUid: vi.fn().mockResolvedValue("a"),
}));
vi.mock("../../../src/dal/user", () => ({
  getPartialUser: vi.fn().mockResolvedValue({ name: "ana" }),
}));
vi.mock("../../../src/services/attack-leaderboard", () => ({
  submitAttackScore: vi.fn().mockResolvedValue(1),
}));

const app = express().use(express.json()).use("/attack", attack);
const run = {
  difficulty: "normal",
  score: 10_920,
  wave: 12,
  wpm: 60,
  acc: 100,
  elapsedMs: 90_000,
};

describe("attack results", () => {
  it("saves a long combo run", async () => {
    await request(app).post("/attack/result").send(run).expect(200);
  });

  it("refuses a score the typing cannot explain", async () => {
    await request(app)
      .post("/attack/result")
      .send({ ...run, score: 900_000 })
      .expect(422);
  });
});
