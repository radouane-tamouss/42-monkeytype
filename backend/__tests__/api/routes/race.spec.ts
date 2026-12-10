import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import race from "../../../src/api/routes/race";

vi.mock("../../../src/utils/require-uid", () => ({
  requireUid: vi.fn().mockResolvedValue("a"),
}));
vi.mock("../../../src/dal/user", () => ({
  getPartialUser: vi.fn().mockResolvedValue({ name: "ana" }),
}));

const app = express().use(express.json()).use("/race", race);

describe("race routes", () => {
  it("creates a room and reports it in the lobby", async () => {
    const created = await request(app)
      .post("/race/rooms")
      .send({ wordCount: 25 })
      .expect(200);
    expect(created.body.data.players).toMatchObject([{ name: "ana" }]);

    const lobby = await request(app).post("/race/lobby").expect(200);
    expect(lobby.body.data).toMatchObject({
      online: 0,
      rooms: [{ host: "ana", players: 1 }],
    });
  });

  it("refuses bad requests with a status", async () => {
    await request(app).post("/race/rooms").send({ wordCount: 7 }).expect(400);
    await request(app).post("/race/rooms/zzzzz/join").expect(404);
  });
});
