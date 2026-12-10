import { beforeEach, describe, expect, it } from "vitest";

import {
  __testing,
  createRoom,
  getLobby,
  joinRoom,
  startRace,
  updateRoom,
} from "../../src/services/race-rooms";

const words = Array.from({ length: 10 }, () => "type");

describe("race rooms", () => {
  beforeEach(() => __testing.reset());

  it("tells you when nobody else is around", () => {
    expect(getLobby("a", 0)).toEqual({ online: 0, rooms: [] });
    expect(getLobby("b", 100).online).toBe(1);
    expect(getLobby("a", 60_000).online).toBe(0);
  });

  it("needs two players and the host to start", () => {
    const { code } = createRoom("a", "ana", 10, 0);
    expect(() => startRace(code, "a", words, 10)).toThrow("Wait for someone");
    joinRoom(code, "b", "bob", 20);
    expect(() => startRace(code, "b", words, 30)).toThrow("Only the host");
    expect(startRace(code, "a", words, 40).phase).toBe("countdown");
    expect(() => joinRoom(code, "c", "cat", 50)).toThrow("racing");
  });

  it("times finishes on the server and reports each once", () => {
    const { code } = createRoom("a", "ana", 10, 0);
    joinRoom(code, "b", "bob", 0);
    startRace(code, "a", words, 0);
    const done = { progress: 1, acc: 98 };

    expect(updateRoom(code, "a", done, 4000).finished).toBeUndefined();
    updateRoom(code, "b", { progress: 0.5, acc: 100 }, 6000);
    updateRoom(code, "a", { progress: 0.5, acc: 100 }, 7000);
    // 49 characters, 8s after the 5s countdown
    expect(updateRoom(code, "a", done, 13_000).finished).toEqual({
      words: 10,
      wpm: 74,
      acc: 98,
    });
    updateRoom(code, "b", { progress: 0.8, acc: 100 }, 13_000);
    expect(updateRoom(code, "a", done, 14_000).finished).toBeUndefined();
    updateRoom(code, "b", done, 20_000);
    expect(updateRoom(code, "a", done, 20_100).room.phase).toBe("finished");
  });

  it("ignores impossible speeds", () => {
    const { code } = createRoom("a", "ana", 10, 0);
    joinRoom(code, "b", "bob", 0);
    startRace(code, "a", words, 0);
    const { finished, room } = updateRoom(
      code,
      "a",
      { progress: 1, acc: 100 },
      5100,
    );
    expect(finished).toBeUndefined();
    expect(room.players[0]?.progress).toBe(0);
  });

  it("drops players who stop polling and hands the room on", () => {
    const { code } = createRoom("a", "ana", 10, 0);
    joinRoom(code, "b", "bob", 0);
    updateRoom(code, "b", { progress: 0, acc: 100 }, 7000);
    const { room } = updateRoom(code, "b", { progress: 0, acc: 100 }, 12_000);
    expect(room.players).toMatchObject([{ name: "bob", isHost: true }]);
  });
});
